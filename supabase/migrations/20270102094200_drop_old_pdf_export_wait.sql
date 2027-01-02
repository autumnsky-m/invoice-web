-- 옛 웹이 문서번호로 부르던 PDF 제한 함수를 지웁니다. 새 웹은 quote_pdf_wait(토큰)을 씁니다.
drop function public.pdf_export_wait(text);
drop function private.pdf_export_wait(text);
