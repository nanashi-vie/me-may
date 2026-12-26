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
 /** POI finds a sheet by its relationship, so a sheet under another name would skip the XML limits. */
 @Test void rejectsASheetThatIsNotNamedXml()throws Exception{
  var out=new ByteArrayOutputStream();
  try(var in=new ZipInputStream(new ByteArrayInputStream(plain()));var zip=new ZipOutputStream(out)){
   ZipEntry e;while((e=in.getNextEntry())!=null){
    zip.putNextEntry(new ZipEntry(e.getName().replace("sheet1.xml","sheet1.bin")));
    zip.write(new String(in.readAllBytes(),java.nio.charset.StandardCharsets.UTF_8).replace("sheet1.xml","sheet1.bin").getBytes(java.nio.charset.StandardCharsets.UTF_8));zip.closeEntry();
   }
  }
  assertThatThrownBy(()->XlsxGuard.open(file(out.toByteArray()))).isInstanceOfSatisfying(BookImportException.class,e->assertThat(e.error).isEqualTo("xlsx_invalid"));
 }
 /** Many runs of one text are still one cell. */
 @Test void limitsACellHoweverManyRunsItHas()throws Exception{
  byte[] bytes;
  try(var wb=new XSSFWorkbook();var out=new ByteArrayOutputStream()){
   var text=new org.apache.poi.xssf.usermodel.XSSFRichTextString();for(int i=0;i<3;i++){var font=wb.createFont();font.setBold(i%2==0);text.append("x".repeat(4000),font);}
   wb.createSheet("A").createRow(0).createCell(0).setCellValue(text);wb.write(out);bytes=out.toByteArray();
  }
  assertThatThrownBy(()->XlsxGuard.open(file(bytes))).isInstanceOfSatisfying(BookImportException.class,e->assertThat(e.error).isEqualTo("xlsx_limit"));
 }
 /** Each sheet stays under its own limit, but POI holds all of them in memory together. */
 @Test void limitsTheXmlOfAllSheetsTogether()throws Exception{
  var out=new ByteArrayOutputStream();
  try(var in=new ZipInputStream(new ByteArrayInputStream(plain()));var zip=new ZipOutputStream(out)){
   ZipEntry e;while((e=in.getNextEntry())!=null){zip.putNextEntry(new ZipEntry(e.getName()));in.transferTo(zip);zip.closeEntry();}
   for(int i=0;i<4;i++){
    zip.putNextEntry(new ZipEntry("xl/worksheets/extra"+i+".xml"));var body=new StringBuilder("<x>");
    for(int n=0;n<140000;n++)body.append("<c r=\"").append(n*7919%100003).append("\"/>");
    zip.write(body.append("</x>").toString().getBytes());zip.closeEntry();
   }
  }
  assertThatThrownBy(()->XlsxGuard.open(file(out.toByteArray()))).isInstanceOfSatisfying(BookImportException.class,e->{
   assertThat(e.error).isEqualTo("xlsx_limit");assertThat(e.issues.getFirst().message()).contains("phức tạp");});
 }
 @Test void countsEachCommentOnItsOwn()throws Exception{
  byte[] bytes;
  try(var wb=new XSSFWorkbook();var out=new ByteArrayOutputStream()){
   var sheet=wb.createSheet("A");var drawing=sheet.createDrawingPatriarch();
   for(int i=0;i<4;i++){
    var comment=drawing.createCellComment(new org.apache.poi.xssf.usermodel.XSSFClientAnchor(0,0,0,0,1,i,3,i+2));
    comment.setString(new org.apache.poi.xssf.usermodel.XSSFRichTextString("x".repeat(4000)));sheet.createRow(i).createCell(0).setCellComment(comment);
   }
   wb.write(out);bytes=out.toByteArray();
  }
  try(var pkg=XlsxGuard.open(file(bytes))){assertThat(pkg.getParts()).isNotEmpty();}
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
