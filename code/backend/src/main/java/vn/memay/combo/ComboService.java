package vn.memay.combo;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.audit.AuditService;
import vn.memay.auth.AdminUser;
import vn.memay.catalogue.BookAccess;
import vn.memay.catalogue.BookValidation;
import vn.memay.common.AdminApiException;
import java.util.*;
import static vn.memay.combo.ComboDtos.*;
/** Combo writes: OWNER only, each one locks the combo, checks its version, then validates against live stock. */
@Service
public class ComboService {
 static final int MAX_BOOKS=50,MAX_IMAGES=8;
 static final long MAX_VND=999_999_999_999L;
 private record Input(String name,String description,Long price,List<Long> topics,List<String> ages,List<Long> books,List<UUID> media){}
 private final JdbcTemplate jdbc;private final BookAccess access;private final AuditService audit;private final ComboQueryService query;
 public ComboService(JdbcTemplate jdbc,BookAccess access,AuditService audit,ComboQueryService query){this.jdbc=jdbc;this.access=access;this.audit=audit;this.query=query;}

 @Transactional
 public ComboDetail create(AdminUser actor,ComboWrite w){
  access.requireOwner(actor);
  if(w.requestId()==null)throw AdminApiException.field("requestId","Thiếu requestId");
  // Replays of one save queue here, so the later one sees the combo the first one committed.
  jdbc.query("select pg_advisory_xact_lock(hashtextextended(?,0))",rs->{},"combo:"+actor.getId()+":"+w.requestId());
  var saved=savedId(actor,w.requestId());
  if(saved!=null)throw alreadySaved(saved);
  Long source;Status status;Input in;
  try{
   // Every field error of the form goes back in one 400, parse errors included.
   var errors=new LinkedHashMap<String,List<String>>();
   source=w.sourceComboId()==null?null:id(w.sourceComboId(),"sourceComboId",errors);
   if(source!=null&&jdbc.queryForList("select id from combo where id=?",Long.class,source).isEmpty())error(errors,"sourceComboId","Không tìm thấy combo nguồn");
   status=w.status()==null?Status.HIDDEN:w.status();
   if(status==Status.RETIRED)error(errors,"status","Combo mới chỉ lưu Ẩn hoặc Xuất bản");
   in=validate(w,status,List.of(),Set.of(),false,errors);
   requireImages(in.media(),actor,null);
  }catch(AdminApiException e){
   // A save with this requestId may have committed while we waited (e.g. on its photo rows): answer as a replay.
   var committed=savedId(actor,w.requestId());
   throw committed==null?e:alreadySaved(committed);
  }
  var ids=jdbc.queryForList("insert into combo(code,name,description,price_vnd,status,source_combo_id,request_id,published_at,created_by) values('CB-'||lpad(nextval('combo_code_seq')::text,6,'0'),?,?,?,?,?,?,case when ?='PUBLISHED' then now() end,?) on conflict(created_by,request_id) do nothing returning id",
   Long.class,in.name(),in.description(),in.price(),status.name(),source,w.requestId(),status.name(),actor.getId());
  if(ids.isEmpty())throw alreadySaved(savedId(actor,w.requestId()));
  long id=ids.getFirst();
  write(id,in,List.of(),List.of());
  audit.record(actor,"COMBO",id,"COMBO_CREATE",Map.of(),state(id),0);
  return query.detail(id,actor);
 }

 @Transactional
 public ComboDetail update(AdminUser actor,long id,ComboWrite w){
  access.requireOwner(actor);
  var current=lock(id,w.version());
  // A missing list would otherwise empty the combo: an edit always sends its books, even none.
  if(w.bookCopyIds()==null)throw AdminApiException.field("bookCopyIds","Thiếu danh sách sách");
  var oldBooks=books(id);
  var parse=new LinkedHashMap<String,List<String>>();
  if(!ids(w.bookCopyIds(),"bookCopyIds",parse).equals(oldBooks)&&parse.isEmpty()&&sold(id))throw new AdminApiException(409,"combo_items_locked");
  Status target=w.status()==null?current:w.status();
  requireTransition(current,target);
  var in=validate(w,target,oldBooks,new HashSet<>(jdbc.queryForList("select topic_id from combo_topic where combo_id=?",Long.class,id)),current==Status.PUBLISHED,new LinkedHashMap<>());
  requireImages(in.media(),actor,id);
  var before=state(id);
  jdbc.update("update combo set name=?,description=?,price_vnd=?,status=?,published_at=case when ?='PUBLISHED' then coalesce(published_at,now()) else published_at end,version=version+1,updated_at=now() where id=?",
   in.name(),in.description(),in.price(),target.name(),target.name(),id);
  write(id,in,oldBooks,jdbc.queryForList("select media_id from combo_image where combo_id=? order by position",UUID.class,id));
  record(actor,id,before,state(id),w.version()+1);
  return query.detail(id,actor);
 }

 @Transactional
 public ComboDetail status(AdminUser actor,long id,StatusWrite w){
  access.requireOwner(actor);
  var current=lock(id,w.version());
  if(w.status()==null)throw AdminApiException.field("status","Chọn trạng thái");
  if(w.status()==current)return query.detail(id,actor);
  requireTransition(current,w.status());
  if(w.status()==Status.PUBLISHED){
   var d=query.detail(id,actor);
   var media=d.images().stream().map(i->UUID.fromString(i.id())).toList();
   validate(new ComboWrite(w.version(),null,d.name(),d.description(),d.priceVnd(),d.topicIds(),d.ageGroups(),d.books().stream().map(ComboBook::bookCopyId).toList(),media,Status.PUBLISHED,null),
    Status.PUBLISHED,List.of(),d.topicIds().stream().map(Long::valueOf).collect(java.util.stream.Collectors.toSet()),false,new LinkedHashMap<>());
   requireImages(media,actor,id);
  }
  jdbc.update("update combo set status=?,published_at=case when ?='PUBLISHED' then coalesce(published_at,now()) else published_at end,version=version+1,updated_at=now() where id=?",w.status().name(),w.status().name(),id);
  audit.record(actor,"COMBO",id,"COMBO_STATUS",Map.of("status",current.name()),Map.of("status",w.status().name()),w.version()+1);
  return query.detail(id,actor);
 }

 private Status lock(long id,Long version){
  var rows=jdbc.queryForList("select status,version from combo where id=? for update",id);
  if(rows.isEmpty())throw new AdminApiException(404,"not_found");
  if(version==null)throw AdminApiException.field("version","Thiếu version");
  long actual=((Number)rows.getFirst().get("version")).longValue();
  if(actual!=version)throw AdminApiException.conflict(actual);
  return Status.valueOf((String)rows.getFirst().get("status"));
 }
 private boolean sold(long id){return Boolean.TRUE.equals(jdbc.queryForObject("select "+ComboQueryService.SOLD+" from combo c where c.id=?",Boolean.class,id));}
 private List<Long> books(long id){return jdbc.queryForList("select book_copy_id from combo_item where combo_id=? order by position",Long.class,id);}
 private static void requireTransition(Status from,Status to){
  if(from==Status.RETIRED&&to==Status.PUBLISHED)throw AdminApiException.field("status","Chuyển combo Lưu trữ về Ẩn trước khi xuất bản");
 }
 private Long savedId(AdminUser actor,UUID requestId){
  var ids=jdbc.queryForList("select id from combo where created_by=? and request_id=?",Long.class,actor.getId(),requestId);
  return ids.isEmpty()?null:ids.getFirst();
 }
 private static AdminApiException alreadySaved(long id){return new AdminApiException(409,"combo_already_saved",Map.of("id",List.of(Long.toString(id))),null);}

 /** Saving hidden needs only a name; publishing needs the whole combo. A combo already published re-checks stock only for books just added. */
 private Input validate(ComboWrite w,Status target,List<Long> oldBooks,Set<Long> oldTopics,boolean publishedBefore,Map<String,List<String>> errors){
  String name=BookValidation.trim(w.name()),description=BookValidation.trim(w.description());
  if(name==null||name.length()>300)error(errors,"name","Nhập tên combo, tối đa 300 ký tự");
  Long price=w.priceVnd();
  if(price!=null&&(price<1||price>MAX_VND))error(errors,"priceVnd","Giá từ 1 đến 999.999.999.999đ");
  var topics=ids(w.topicIds(),"topicIds",errors);
  if(new HashSet<>(topics).size()!=topics.size())error(errors,"topicIds","Mỗi chủ đề chỉ chọn một lần");
  else if(!topics.isEmpty()){
   var active=new HashMap<Long,Boolean>();
   jdbc.query("select id,active from topic where id in ("+ComboQueryService.marks(topics.size())+")",rs->{active.put(rs.getLong(1),rs.getBoolean(2));},topics.toArray());
   if(topics.stream().anyMatch(t->!active.containsKey(t)||!oldTopics.contains(t)&&!active.get(t)))error(errors,"topicIds","Chủ đề không tồn tại hoặc đang tắt");
  }
  var ages=w.ageGroups()==null?List.<String>of():w.ageGroups();
  if(new HashSet<>(ages).size()!=ages.size()||!BookValidation.AGES.containsAll(ages))error(errors,"ageGroups","Độ tuổi không hợp lệ");
  var books=ids(w.bookCopyIds(),"bookCopyIds",errors);
  if(new HashSet<>(books).size()!=books.size())error(errors,"bookCopyIds","Mỗi mã sách chỉ chọn một lần");
  if(books.size()>MAX_BOOKS)error(errors,"bookCopyIds","Combo có tối đa 50 sách");
  if(!books.isEmpty()&&jdbc.queryForObject("select count(*) from book_copy where id in ("+ComboQueryService.marks(books.size())+")",Long.class,books.toArray())!=new HashSet<>(books).size())
   error(errors,"bookCopyIds","Không tìm thấy một số sách");
  var media=w.mediaIds()==null?List.<UUID>of():w.mediaIds();
  if(media.contains(null)||new HashSet<>(media).size()!=media.size())error(errors,"mediaIds","Mỗi ảnh chỉ chọn một lần");
  if(media.size()>MAX_IMAGES)error(errors,"mediaIds","Combo có tối đa 8 ảnh");
  if(target==Status.PUBLISHED){
   if(price==null)error(errors,"priceVnd","Nhập giá combo trước khi xuất bản");
   if(books.size()<2)error(errors,"bookCopyIds","Combo cần từ 2 đến 50 sách");
   if(media.isEmpty())error(errors,"mediaIds","Cần ít nhất 1 ảnh để xuất bản");
   var checked=books.stream().filter(b->!publishedBefore||!oldBooks.contains(b)).distinct().toList();
   if(!checked.isEmpty()){
    var blocked=jdbc.queryForList("select b.book_code from book_copy b where b.id in ("+ComboQueryService.marks(checked.size())+") and (b.deleted_at is not null or "+ComboQueryService.STOCK+"<1) order by b.book_code",String.class,checked.toArray());
    if(!blocked.isEmpty())error(errors,"bookCopyIds","Hết hàng hoặc trong Thùng rác: "+String.join(", ",blocked));
   }
  }
  if(!errors.isEmpty())throw new AdminApiException(400,"validation_error",errors,null);
  return new Input(name,description,price,topics,ages,books,media);
 }
 private static void error(Map<String,List<String>> errors,String field,String message){errors.computeIfAbsent(field,k->new ArrayList<>()).add(message);}
 /** The ids that parse; each bad one adds a field error (once per field) instead of stopping the check. */
 private static List<Long> ids(List<String> raw,String field,Map<String,List<String>> errors){
  if(raw==null)return List.of();
  var out=new ArrayList<Long>();for(String s:raw){var v=id(s,field,errors);if(v!=null)out.add(v);}return out;
 }
 private static Long id(String raw,String field,Map<String,List<String>> errors){
  try{long v=Long.parseLong(raw.strip());if(v>0)return v;}catch(RuntimeException e){}
  if(!errors.getOrDefault(field,List.of()).contains("Mã không hợp lệ"))error(errors,field,"Mã không hợp lệ");
  return null;
 }
 /** A photo joins only as a finished combo upload of this owner, or one already on this combo. */
 private void requireImages(List<UUID> media,AdminUser actor,Long combo){
  for(UUID m:media)
   if(jdbc.queryForList("select u.media_id from hero_banner_upload u join image_job j on j.id=u.job_id where u.media_id=? and u.purpose='COMBO' and j.status='READY' and u.expires_at>clock_timestamp()"
    +" and not exists(select 1 from combo_image x where x.media_id=u.media_id and x.combo_id is distinct from cast(? as bigint))"
    +" and (u.owner_id=? or exists(select 1 from combo_image x where x.media_id=u.media_id and x.combo_id=cast(? as bigint))) for update of u",UUID.class,m,combo,actor.getId(),combo).isEmpty())
    throw new AdminApiException(409,"combo_image_unavailable",Map.of("mediaIds",List.of(m.toString())),null);
 }
 /** Attached photos never expire; a removed one gets a day before cleanup takes it. */
 private void write(long id,Input in,List<Long> oldBooks,List<UUID> oldMedia){
  if(!in.books().equals(oldBooks)){
   jdbc.update("delete from combo_item where combo_id=?",id);
   for(int i=0;i<in.books().size();i++)jdbc.update("insert into combo_item(combo_id,book_copy_id,position) values(?,?,?)",id,in.books().get(i),i);
  }
  jdbc.update("delete from combo_image where combo_id=?",id);
  for(UUID m:oldMedia)if(!in.media().contains(m))jdbc.update("update hero_banner_upload set expires_at=clock_timestamp()+interval '24 hours' where media_id=?",m);
  for(int i=0;i<in.media().size();i++){
   jdbc.update("update hero_banner_upload set expires_at='infinity' where media_id=?",in.media().get(i));
   jdbc.update("insert into combo_image(combo_id,position,media_id) values(?,?,?)",id,i,in.media().get(i));
  }
  jdbc.update("delete from combo_topic where combo_id=?",id);
  for(long t:in.topics())jdbc.update("insert into combo_topic(combo_id,topic_id) values(?,?)",id,t);
  jdbc.update("delete from combo_age_group where combo_id=?",id);
  for(String a:in.ages())jdbc.update("insert into combo_age_group(combo_id,age_group) values(?,?)",id,a);
 }
 private Map<String,Object> state(long id){
  var r=jdbc.queryForMap("select code,name,description,price_vnd,status,source_combo_id from combo where id=?",id);
  var s=new HashMap<String,Object>();
  s.put("code",r.get("code"));s.put("name",r.get("name"));s.put("description",r.get("description"));s.put("priceVnd",r.get("price_vnd"));s.put("status",r.get("status"));
  s.put("sourceComboId",r.get("source_combo_id")==null?null:r.get("source_combo_id").toString());
  s.put("topicIds",jdbc.queryForList("select cast(topic_id as text) from combo_topic where combo_id=? order by topic_id",String.class,id));
  s.put("ageGroups",jdbc.queryForList("select age_group from combo_age_group where combo_id=? order by age_group",String.class,id));
  s.put("bookCopyIds",jdbc.queryForList("select cast(book_copy_id as text) from combo_item where combo_id=? order by position",String.class,id));
  s.put("mediaIds",jdbc.queryForList("select cast(media_id as text) from combo_image where combo_id=? order by position",String.class,id));
  return s;
 }
 /** One event per kind of change: status, photos, the rest. An edit with no visible change still leaves COMBO_UPDATE. */
 private void record(AdminUser actor,long id,Map<String,Object> before,Map<String,Object> after,long version){
  boolean any=false;
  for(var kind:List.of(Map.entry("status","COMBO_STATUS"),Map.entry("mediaIds","COMBO_MEDIA")))
   if(!Objects.equals(before.get(kind.getKey()),after.get(kind.getKey()))){
    audit.record(actor,"COMBO",id,kind.getValue(),only(before,kind.getKey()),only(after,kind.getKey()),version);any=true;
   }
  var restBefore=new HashMap<>(before);var restAfter=new HashMap<>(after);
  for(String k:List.of("status","mediaIds")){restBefore.remove(k);restAfter.remove(k);}
  if(!any||!restBefore.equals(restAfter))audit.record(actor,"COMBO",id,"COMBO_UPDATE",restBefore,restAfter,version);
 }
 private static Map<String,Object> only(Map<String,Object> m,String key){var out=new HashMap<String,Object>();out.put(key,m.get(key));return out;}
}
