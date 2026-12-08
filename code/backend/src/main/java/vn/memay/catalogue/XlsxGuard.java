package vn.memay.catalogue;

import org.apache.poi.openxml4j.opc.*;
import org.apache.poi.openxml4j.util.ZipSecureFile;
import org.apache.poi.util.XMLHelper;
import org.xml.sax.*;
import org.xml.sax.helpers.DefaultHandler;
import java.io.*;
import java.nio.file.*;
import java.util.*;

/** Size, ZIP and XML safety checks shared by every spreadsheet import; opens the package read-only once it passes. */
public final class XlsxGuard {
    private XlsxGuard() {}
    private static final long MAX_XML=60L*1024*1024;
    static final int MAX_CELLS=60000;
    static {
        ZipSecureFile.setMaxEntrySize(MAX_XML);ZipSecureFile.setMaxTextSize(MAX_XML);
        ZipSecureFile.setMaxFileCount(100);ZipSecureFile.setMinInflateRatio(.01);
    }
    /** Preflights the file, then opens it read-only; rejects macros, embedded objects and external links. Caller closes. */
    public static OPCPackage open(Path file) throws Exception {
        preflight(file);
        var pkg=OPCPackage.open(file.toFile(),PackageAccess.READ);
        try {
            for(var relation:pkg.getRelationships()) if(relation.getTargetMode()==TargetMode.EXTERNAL)bad("Không nhận liên kết ngoài.");
            for(var part:pkg.getParts()) {
                String contentType=part.getContentType().toLowerCase(Locale.ROOT);
                if(contentType.contains("macroenabled") || contentType.contains("vba") || contentType.contains("oleobject"))bad("Không nhận workbook macro hoặc đối tượng nhúng.");
                if(!part.isRelationshipPart())for(var relation:part.getRelationships())if(relation.getTargetMode()==TargetMode.EXTERNAL)bad("Không nhận liên kết ngoài; dán URL dạng text.");
            }
            return pkg;
        } catch(Exception e) { pkg.revert();throw e; }
    }
    private static void preflight(Path file) throws Exception {
        long total=0;int count=0;int[] stringsAndStyles={0,0};
        try(var zip=new ZipSecureFile(file.toFile())) {
            var entries=zip.getEntries();var names=new HashSet<String>();
            while(entries.hasMoreElements()) {
                var e=entries.nextElement();String name=e.getName();
                if(++count>100 || !names.add(name) || e.getSize()>MAX_XML || name.contains(".."))bad("Cấu trúc ZIP không hợp lệ hoặc vượt giới hạn.");
                if(name.toLowerCase(Locale.ROOT).matches(".*(vbaproject|embeddings/|activex/|externallinks/).*"))bad("Không nhận macro, đối tượng nhúng hoặc liên kết workbook.");
                try(var in=zip.getInputStream(e)) {
                    byte[] buffer=new byte[8192];int n;
                    while((n=in.read(buffer))!=-1){total+=n;if(total>MAX_XML)limit("Tổng dữ liệu giải nén tối đa 60 MiB.");}
                }
                if(name.endsWith(".xml") || name.endsWith(".rels"))try(var in=zip.getInputStream(e)) {
                    parse(in,new DefaultHandler() {
                        int nodes=0, cellText=0;boolean scalar;
                        @Override public void startElement(String uri,String local,String q,Attributes a) {
                            if(++nodes>150000)limit("XML quá phức tạp.");
                            if(local.equals("si") && ++stringsAndStyles[0]>20000)limit("Tối đa 20000 shared strings.");
                            if(local.equals("xf") && ++stringsAndStyles[1]>20000)limit("Tối đa 20000 styles.");
                            if(local.equals("t") || local.equals("v")){cellText=0;scalar=true;}
                        }
                        @Override public void endElement(String uri,String local,String q) {if(local.equals("t") || local.equals("v"))scalar=false;}
                        @Override public void characters(char[] ch,int start,int length) { if(scalar){cellText+=length;if(cellText>10000)limit("Nội dung XML/ô vượt giới hạn.");} }
                    });
                }
            }
        }
    }
    public static void parse(InputStream in,DefaultHandler handler) throws Exception {
        var reader=XMLHelper.newXMLReader();reader.setFeature("http://apache.org/xml/features/disallow-doctype-decl",true);
        reader.setErrorHandler(new DefaultHandler() {
            @Override public void error(SAXParseException e) throws SAXException {throw e;}
            @Override public void fatalError(SAXParseException e) throws SAXException {throw e;}
        });
        reader.setContentHandler(handler);reader.setEntityResolver((publicId,systemId)->{throw new SAXException("external_entity");});
        reader.parse(new InputSource(in));
    }
    static void bad(String message) { throw BookImportException.file(422,"xlsx_invalid",message); }
    static void limit(String message) { throw BookImportException.file(413,"xlsx_limit",message); }

}
