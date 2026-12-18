import logging
import os
import re
import sys
from datetime import datetime

import pandas as pd
import pdfplumber

try:
    import pymupdf
except ImportError:
    import fitz as pymupdf

INPUT_PDF_FILE = "JNTU IT.pdf"
OUTPUT_DIRECTORY = "Extraction_Output"
PHOTOS_DIRECTORY = os.path.join(OUTPUT_DIRECTORY, "Student_Photos")
OUTPUT_CSV_FILE = os.path.join(OUTPUT_DIRECTORY, "Results.csv")
CSV_COLUMNS = ["Roll No", "Name", "Course", "Blood Group", "DOB", "Phone", "Address"]

logger = logging.getLogger("Extract")


def sanitize_address_text(address_text):
    if not address_text:
        return "-"
    address_text = address_text.replace("\n", " ").strip()
    if not address_text:
        return "-"
    address_text = re.sub(
        r"Valid up to\s+[A-Za-z]+\s+\d{4}", "", address_text, flags=re.IGNORECASE
    )
    address_text = address_text.replace("PRINCIPAL", "").strip()
    address_text = re.sub(r"\s+", " ", address_text).strip()
    return address_text if address_text else "-"


def format_date_string(date_string):
    if not date_string:
        return "-"
    try:
        date_object = datetime.strptime(date_string, "%m/%d/%Y")
        return date_object.strftime("%d-%m-%Y")
    except ValueError:
        return "-"


def choose_best_image(images):
    best_image = None
    max_pixel_area = 0
    for image in images:
        image_width = image.get("width") or 0
        image_height = image.get("height") or 0
        if image_width <= 0 or image_height <= 0:
            continue
        image_area = image_width * image_height
        aspect_ratio = image_width / image_height
        if (
            image_area > 5000
            and image_width >= 50
            and image_height >= 50
            and 0.6 <= aspect_ratio <= 1.5
            and image_area > max_pixel_area
        ):
            max_pixel_area = image_area
            best_image = image
    return best_image


def parse_student_record(raw_text):
    if not raw_text:
        return None
    roll_no_match = re.search(r"Roll\s*No:\s*([A-Z0-9]+)", raw_text, re.IGNORECASE)
    if not roll_no_match:
        return None
    roll_number = roll_no_match.group(1).strip()

    name = "-"
    name_match = re.search(
        r"Phone:[^\n]*\n(.*?)\n?\s*Course:", raw_text, re.DOTALL | re.IGNORECASE
    )
    if name_match:
        name = name_match.group(1)
    else:
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        for index, line in enumerate(lines):
            if line.lower().startswith("course:") and index > 0:
                candidate = lines[index - 1]
                if not candidate.lower().startswith(("roll no", "blood group", "dob")):
                    name = candidate
                break
    name = re.sub(r"\s+", " ", name).strip() or "-"

    course_match = re.search(r"Course:\s*([^\n]*)", raw_text, re.IGNORECASE)
    course_name = course_match.group(1).strip() if course_match else "-"

    blood_group_match = re.search(r"Blood\s*Group:\s*([^\n]*)", raw_text, re.IGNORECASE)
    blood_group = blood_group_match.group(1).strip() if blood_group_match else "-"
    if (
        not blood_group
        or "DOB" in blood_group.upper()
        or not re.fullmatch(r"(?:A|B|AB|O)[+-]", blood_group.upper())
    ):
        blood_group = "-"

    dob_match = re.search(r"DOB:\s*(\d{1,2}/\d{1,2}/\d{4})", raw_text, re.IGNORECASE)
    raw_dob = dob_match.group(1).strip() if dob_match else ""
    formatted_dob = format_date_string(raw_dob)

    phone_match = re.search(
        r"Ph\.?\s*No\.?:?\s*([\d\s-]{10,})", raw_text, re.IGNORECASE
    )
    phone_number = "-"
    if phone_match:
        digits_only = re.sub(r"\D", "", phone_match.group(1))
        if len(digits_only) >= 10:
            phone_number = digits_only

    address_match = re.search(
        r"PRINCIPAL\s+(.*?)\s+Ph\.?\s*No\.?:", raw_text, re.DOTALL | re.IGNORECASE
    )
    if not address_match:
        address_match = re.search(
            r"Valid\s+up\s+to\s+[^\n]+\s+(.*?)\s+Ph\.?\s*No\.?:",
            raw_text,
            re.DOTALL | re.IGNORECASE,
        )
    raw_address = address_match.group(1) if address_match else ""
    cleaned_address = sanitize_address_text(raw_address)

    return {
        "Roll No": roll_number,
        "Name": name,
        "Course": course_name,
        "Blood Group": blood_group,
        "DOB": formatted_dob,
        "Phone": phone_number,
        "Address": cleaned_address,
    }


def extract_student_data(pdf_source_path):
    logger.info(f"Starting extraction for: {pdf_source_path}")
    os.makedirs(PHOTOS_DIRECTORY, exist_ok=True)
    try:
        pdf_image_doc = pymupdf.open(pdf_source_path)
    except Exception as e:
        logger.error(f"Error opening PDF: {e}")
        sys.exit(1)
    extracted_records = []
    seen_rolls = set()
    with pdfplumber.open(pdf_source_path) as pdf_text_doc:
        logger.info(f"Processing {len(pdf_text_doc.pages)} pages...")
        for page_index, page_content in enumerate(pdf_text_doc.pages):
            raw_text = page_content.extract_text(x_tolerance=6)
            if not raw_text:
                logger.warning(f"Skipping page {page_index + 1}: no extractable text")
                continue
            record = parse_student_record(raw_text)
            if not record:
                logger.warning(
                    f"Skipping page {page_index + 1}: missing or invalid Roll No"
                )
                continue
            roll_number = record["Roll No"]
            if roll_number in seen_rolls:
                logger.warning(
                    f"Skipping page {page_index + 1}: duplicate Roll No {roll_number}"
                )
                continue
            seen_rolls.add(roll_number)
            extracted_records.append(record)
            try:
                page_image_container = pdf_image_doc[page_index]
                image_list = page_image_container.get_images(full=True)
                images = []
                for img_info in image_list:
                    xref_id = img_info[0]
                    try:
                        images.append(pdf_image_doc.extract_image(xref_id))
                    except Exception as e:
                        logger.warning(
                            f"Failed extracting image on page {page_index + 1}: {e}"
                        )
                best_image = choose_best_image(images)
                if best_image:
                    image_file_name = f"{roll_number}.{best_image['ext']}"
                    image_save_path = os.path.join(PHOTOS_DIRECTORY, image_file_name)
                    with open(image_save_path, "wb") as img_file:
                        img_file.write(best_image["image"])
                else:
                    logger.warning(
                        f"No suitable student photo found on page {page_index + 1} for {roll_number}"
                    )
            except Exception as e:
                logger.warning(
                    f"Failed processing photo for {roll_number} on page {page_index + 1}: {e}"
                )
    pdf_image_doc.close()
    return extracted_records


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(message)s",
        datefmt="%H:%M:%S",
    )
    os.makedirs(OUTPUT_DIRECTORY, exist_ok=True)
    student_data = extract_student_data(INPUT_PDF_FILE)
    dataframe = pd.DataFrame(student_data, columns=CSV_COLUMNS)
    dataframe = dataframe.fillna("-")
    dataframe.to_csv(OUTPUT_CSV_FILE, index=False)
    print("-" * 30)
    print(f"SUCCESS! Data saved to: {OUTPUT_CSV_FILE}")
