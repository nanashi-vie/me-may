package vn.memay.catalogue;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import java.io.*;
import java.nio.file.*;
import java.util.zip.*;
import static org.assertj.core.api.Assertions.*;
class XlsxGuardTest {
 private static byte[] plain()throws IOException{try(var wb=new XSSFWorkbook();var out=new ByteArrayOutputStream()){wb.createSheet("A").createRow(0).createCell(0).setCellValue("x");wb.write(out);return out.toByteArray();}}
 /** Copies a plain workbook and adds one extra ZIP entry. */
 private static byte[] withEntry(String name,String body)throws IOException{
  var out=new ByteArrayOutputStream();
  try(var in=new ZipInputStream(new ByteArrayInputStream(plain()));var zip=new ZipOutputStream(out)){
   ZipEntry e;while((e=in.getNextEntry())!=null){zip.putNextEntry(new ZipEntry(e.getName()));in.transferTo(zip);zip.closeEntry();}
   zip.putNextEntry(new ZipEntry(name));zip.write(body.getBytes());zip.closeEntry();
  }
  return out.toByteArray();
 }
 private static Path file(byte[] bytes)throws IOException{var f=Files.createTempFile("guard",".xlsx");Files.write(f,bytes);f.toFile().deleteOnExit();return f;}
 @Test void opensPlainWorkbook()throws Exception{
  try(var pkg=XlsxGuard.open(file(plain()));var wb=new XSSFWorkbook(pkg)){assertThat(wb.getNumberOfSheets()).isEqualTo(1);}
 }
 @Test void rejectsMacroWorkbook(){
  assertThatThrownBy(()->XlsxGuard.open(file(withEntry("xl/vbaProject.bin","x")))).isInstanceOfSatisfying(BookImportException.class,e->{
   assertThat(e.status).isEqualTo(422);assertThat(e.error).isEqualTo("xlsx_invalid");});
 }
 @Test void rejectsExternalLink(){
  assertThatThrownBy(()->XlsxGuard.open(file(withEntry("xl/externalLinks/externalLink1.xml","<x/>")))).isInstanceOfSatisfying(BookImportException.class,e->{
   assertThat(e.status).isEqualTo(422);assertThat(e.error).isEqualTo("xlsx_invalid");});
 }
}
