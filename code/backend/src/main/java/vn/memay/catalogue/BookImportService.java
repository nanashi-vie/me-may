package vn.memay.catalogue;

import org.springframework.stereotype.Service;
import java.util.*;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookImportDtos.*;

@Service
public class BookImportService {
    private final BookAccess access;private final BookImportGate gate;private final BookImportParser parser;
    private final BookImportValidator validator;private final BookImportStore store;private final BookImportTransaction transactions;
    private final BookImportV5Reader v5Reader;private final BookImportV5Plan v5Plan;
    public BookImportService(BookAccess access,BookImportGate gate,BookImportParser parser,BookImportValidator validator,BookImportStore store,BookImportTransaction transactions,
                             BookImportV5Reader v5Reader,BookImportV5Plan v5Plan) {
        this.access=access;this.gate=gate;this.parser=parser;this.validator=validator;this.store=store;this.transactions=transactions;this.v5Reader=v5Reader;this.v5Plan=v5Plan;
    }
    public ImportOptions options() { return v5Plan.options(); }
    private ImportDocument read(AdminUser actor,String filename,byte[] bytes) {
        try { return validator.normalize(parser.parse(filename,bytes)); }
        catch(BookImportException e){gate.charge(actor.getId());throw e;}
    }
    private List<CellRow> parse(AdminUser actor,String filename,byte[] bytes) {
        try { return parser.parse(filename,bytes); }
        catch(BookImportException e){gate.charge(actor.getId());throw e;}
    }
    /** V5 document before the DB comparison: reader issues, rows and (when the reader found nothing) the fingerprint. */
    ImportDocument readV5(List<CellRow> rows) {
        var read=v5Reader.read(rows,options());var issues=read.issues();
        return new ImportDocument(List.of(),cap(issues),issues.size(),rows.size(),issues.isEmpty()?BookImportFingerprint.digestV5(read.rows()):null,5,read.rows(),null);
    }
    private static List<ImportIssue> cap(List<ImportIssue> issues) { return List.copyOf(issues.subList(0,Math.min(BookImportSchema.MAX_ISSUES,issues.size()))); }
    private ImportPreview previewV5(AdminUser actor,List<CellRow> rows) {
        var document=readV5(rows);
        var receipt=document.fingerprint()==null?Optional.<ImportReceipt>empty():store.find(document.fingerprint());
        if(receipt.isPresent())return new ImportPreview(document,receipt.get());
        gate.charge(actor.getId());
        var plan=v5Plan.build(document,false);
        var issues=new ArrayList<>(document.issues());issues.addAll(plan.issues());
        int total=document.totalIssues()+plan.issues().size();
        return new ImportPreview(new ImportDocument(List.of(),cap(issues),total,document.rowCount(),total==0?document.fingerprint():null,5,document.v5Rows(),plan.items()),null);
    }
    public ImportPreview preview(AdminUser actor,String filename,byte[] bytes) {
        access.requireOwner(actor);
        try(var permit=gate.acquire(actor.getId())) {
            var rows=parse(actor,filename,bytes);
            if(!rows.isEmpty() && rows.getFirst().schemaVersion()==5)return previewV5(actor,rows);
            ImportDocument document;
            try { document=validator.normalize(rows); }
            catch(BookImportException e){gate.charge(actor.getId());throw e;}
            var receipt=store.find(document.fingerprint());if(receipt.isPresent())return new ImportPreview(document,receipt.get());
            gate.charge(actor.getId());
            try {transactions.resolve(document,false);}
            catch(BookImportException e) {
                var issues=new ArrayList<>(document.issues());issues.addAll(e.issues);
                document=new ImportDocument(document.groups(),List.copyOf(issues.subList(0,Math.min(1000,issues.size()))),document.totalIssues()+e.totalIssues,document.rowCount(),null,document.schemaVersion());
            }
            return new ImportPreview(document,null);
        }
    }
    private CommitResult confirmV5(AdminUser actor,List<CellRow> rows,String expected) {
        var document=readV5(rows);
        if(!document.valid()){gate.charge(actor.getId());throw BookImportTransaction.invalid(document.issues(),document.totalIssues());}
        if(!Objects.equals(expected,document.fingerprint())) {
            gate.charge(actor.getId());throw BookImportException.file(409,"fingerprint_mismatch","File đã thay đổi; kiểm tra lại trước khi import.");
        }
        var receipt=store.find(document.fingerprint());if(receipt.isPresent())return new CommitResult(receipt.get(),false);
        gate.charge(actor.getId());return transactions.commitV5(actor,document);
    }
    public CommitResult confirm(AdminUser actor,String filename,byte[] bytes,String expected) {
        access.requireOwner(actor);
        try(var permit=gate.acquire(actor.getId())) {
            var rows=parse(actor,filename,bytes);
            if(!rows.isEmpty() && rows.getFirst().schemaVersion()==5)return confirmV5(actor,rows,expected);
            ImportDocument document;
            try { document=validator.normalize(rows); }
            catch(BookImportException e){gate.charge(actor.getId());throw e;}
            if(!document.valid()){gate.charge(actor.getId());throw BookImportTransaction.invalid(document.issues(),document.totalIssues());}
            if(!Objects.equals(expected,document.fingerprint())) {
                gate.charge(actor.getId());throw BookImportException.file(409,"fingerprint_mismatch","File đã thay đổi; kiểm tra lại trước khi import.");
            }
            var receipt=store.find(document.fingerprint());if(receipt.isPresent())return new CommitResult(receipt.get(),false);
            gate.charge(actor.getId());return transactions.commit(actor,document);
        }
    }
}
