import PyPDF2
import sys

def extract_text(pdf_path, txt_path):
    with open(pdf_path, 'rb') as f_in, open(txt_path, 'w', encoding='utf-8') as f_out:
        reader = PyPDF2.PdfReader(f_in)
        for page_num in range(len(reader.pages)):
            page = reader.pages[page_num]
            text = page.extract_text()
            if text:
                f_out.write(f"--- Page {page_num + 1} ---\n")
                f_out.write(text)
                f_out.write("\n\n")

if __name__ == '__main__':
    extract_text(sys.argv[1], sys.argv[2])
