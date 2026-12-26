package vn.memay.combo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;
class ComboAdminApiTest extends ComboTestSupport {
 @Test void createPublishAndRead()throws Exception{
  var books=books(5,1);var media=List.of(image(),image(),image());
  var c=created(body("Combo Tết",350000L,"PUBLISHED",books,media));
  assertThat(c.path("code").asString()).matches("CB-\\d{6}");
  assertThat(c.path("status").asString()).isEqualTo("PUBLISHED");
  assertThat(c.path("priceVnd").asLong()).isEqualTo(350000);
  assertThat(c.path("itemCount").asInt()).isEqualTo(5);
  assertThat(c.path("inStock").asBoolean()).isTrue();assertThat(c.path("sold").asBoolean()).isFalse();
  assertThat(ids(c.path("books"),"bookCopyId")).containsExactlyElementsOf(books.stream().map(String::valueOf).toList());
  assertThat(ids(c.path("images"),"id")).containsExactlyElementsOf(media.stream().map(UUID::toString).toList());
  assertThat(c.path("images").get(0).path("url").asString()).isEqualTo(ROOT+"/images/"+media.getFirst()+"/content");
  assertThat(c.path("coverUrl").asString()).isEqualTo(ROOT+"/images/"+media.getFirst()+"/content");
  assertThat(c.path("referenceVnd").asLong()).isEqualTo(50000);assertThat(c.path("savingVnd").isNull()).isTrue();
  assertThat(c.path("ageGroups").get(0).asString()).isEqualTo("AGE_4_6");
  assertThat(get(c).path("books").size()).isEqualTo(5);
  assertThat(jdbc.queryForObject("select count(*) from combo where published_at is not null",Long.class)).isEqualTo(1);
  assertThat(jdbc.queryForObject("select count(*) from hero_banner_upload where expires_at='infinity'",Long.class)).isEqualTo(3);
  assertThat(jdbc.queryForList("select action from audit_event where target_type='COMBO'",String.class)).containsExactly("COMBO_CREATE");
  var list=tree(api.send("GET",ROOT,null,false));
  assertThat(list.path("totalElements").asLong()).isEqualTo(1);assertThat(list.path("items").get(0).path("code").asString()).isEqualTo(c.path("code").asString());
 }
 @Test void publishNeedsEverything()throws Exception{
  var books=books(3,1);var img=List.of(image());
  field(create(body("A",null,"PUBLISHED",books,img)),"priceVnd");
  field(create(body("A",1000L,"PUBLISHED",books.subList(0,1),img)),"bookCopyIds");
  field(create(body("A",1000L,"PUBLISHED",books(51,1),img)),"bookCopyIds");
  field(create(body("A",1000L,"PUBLISHED",books,List.of())),"mediaIds");
  field(create(body("A",1000L,"PUBLISHED",List.of(books.get(0),books.get(0),books.get(1)),img)),"bookCopyIds");
  stock(books.get(2),0);field(create(body("A",1000L,"PUBLISHED",books,img)),"bookCopyIds");stock(books.get(2),1);
  jdbc.update("update book_copy set deleted_at=now() where id=?",books.get(1));field(create(body("A",1000L,"PUBLISHED",books,img)),"bookCopyIds");
  assertThat(jdbc.queryForObject("select count(*) from combo",Long.class)).isZero();
  var hidden=created(body("Chỉ tên",null,"HIDDEN",List.of(),List.of()));
  assertThat(hidden.path("status").asString()).isEqualTo("HIDDEN");assertThat(hidden.path("code").asString()).matches("CB-\\d{6}");
 }
 @Test void resendingTheSameRequestCreatesOneCombo()throws Exception{
  var b=body("Một lần",null,"HIDDEN",List.of(),List.of());var first=created(b);
  var again=create(b);
  assertThat(again.statusCode()).isEqualTo(409);assertThat(tree(again).path("error").asString()).isEqualTo("combo_already_saved");
  assertThat(tree(again).path("fieldErrors").path("id").get(0).asString()).isEqualTo(first.path("id").asString());
  assertThat(jdbc.queryForObject("select count(*) from combo",Long.class)).isEqualTo(1);
 }
 @Test void duplicateLeavesTheSourceAlone()throws Exception{
  var src=created(body("Nguồn",15000L,"PUBLISHED",books(2,1),List.of(image())));
  var b=body("Bản sao",null,"HIDDEN",List.of(),List.of());b.put("sourceComboId",src.path("id").asString());
  var copy=created(b);
  assertThat(copy.path("sourceComboId").asString()).isEqualTo(src.path("id").asString());
  assertThat(copy.path("sourceComboCode").asString()).isEqualTo(src.path("code").asString());
  var after=get(src);
  assertThat(after.path("version").asLong()).isEqualTo(src.path("version").asLong());
  assertThat(after.path("books")).isEqualTo(src.path("books"));assertThat(after.path("images")).isEqualTo(src.path("images"));
  var missing=body("Mất nguồn",null,"HIDDEN",List.of(),List.of());missing.put("sourceComboId","999999");
  field(create(missing),"sourceComboId");
 }
 @Test void soldOutPublishedComboStillTakesTextEdits()throws Exception{
  var books=books(2,1);var img=List.of(image());var c=created(body("Gốc",15000L,"PUBLISHED",books,img));
  stock(books.get(0),0);
  var r=put(c,body("Đổi tên",15000L,null,books,img));
  assertThat(r.statusCode()).as(r.body()).isEqualTo(200);var edited=tree(r);
  assertThat(edited.path("name").asString()).isEqualTo("Đổi tên");assertThat(edited.path("status").asString()).isEqualTo("PUBLISHED");
  assertThat(edited.path("inStock").asBoolean()).isFalse();
  var more=new ArrayList<>(books);more.add(book("Thêm",0));
  field(put(edited,body("Đổi tên",15000L,null,more,img)),"bookCopyIds");
 }
 @Test void soldComboLocksItsBooks()throws Exception{
  var books=books(3,1);var img=List.of(image());var c=created(body("Đã bán",25000L,"PUBLISHED",books,img));
  long order=sell(c,books.get(0));
  assertThat(get(c).path("sold").asBoolean()).isTrue();
  var reversed=new ArrayList<>(books);Collections.reverse(reversed);
  for(var changed:List.of(reversed,books.subList(0,2))){
   var r=put(c,body("Đã bán",25000L,null,changed,img));
   assertThat(r.statusCode()).isEqualTo(409);assertThat(tree(r).path("error").asString()).isEqualTo("combo_items_locked");
  }
  var priced=put(c,body("Đã bán",20000L,null,books,img));assertThat(priced.statusCode()).as(priced.body()).isEqualTo(200);c=tree(priced);
  jdbc.update("update orders set status='CANCELLED' where id=?",order);
  var r=put(c,body("Đã bán",20000L,null,reversed,img));assertThat(r.statusCode()).as(r.body()).isEqualTo(200);c=tree(r);
  long trashed=sell(c,books.get(1));assertThat(put(c,body("Đã bán",20000L,null,books,img)).statusCode()).isEqualTo(409);
  jdbc.update("update orders set deleted_at=now() where id=?",trashed);
  r=put(c,body("Đã bán",20000L,null,books,img));assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
  assertThat(tree(r).path("sold").asBoolean()).isFalse();
 }
 @Test void statusChangesValidateAndKeepFirstPublication()throws Exception{
  var books=books(2,1);var img=List.of(image());stock(books.get(1),0);
  var c=created(body("Trạng thái",15000L,"HIDDEN",books,img));
  field(api.send("PATCH",ROOT+"/"+c.path("id").asString()+"/status",json(Map.of("version",c.path("version").asLong(),"status","PUBLISHED")),true),"bookCopyIds");
  stock(books.get(1),1);
  var p=api.send("PATCH",ROOT+"/"+c.path("id").asString()+"/status",json(Map.of("version",c.path("version").asLong(),"status","PUBLISHED")),true);
  assertThat(p.statusCode()).as(p.body()).isEqualTo(200);c=tree(p);
  var first=jdbc.queryForObject("select published_at from combo",java.sql.Timestamp.class);
  for(String s:List.of("HIDDEN","PUBLISHED","RETIRED")){
   p=api.send("PATCH",ROOT+"/"+c.path("id").asString()+"/status",json(Map.of("version",c.path("version").asLong(),"status",s)),true);
   assertThat(p.statusCode()).as(p.body()).isEqualTo(200);c=tree(p);
  }
  assertThat(jdbc.queryForObject("select published_at from combo",java.sql.Timestamp.class)).isEqualTo(first);
  field(api.send("PATCH",ROOT+"/"+c.path("id").asString()+"/status",json(Map.of("version",c.path("version").asLong(),"status","PUBLISHED")),true),"status");
  assertThat(jdbc.queryForList("select action from audit_event where target_type='COMBO' order by id",String.class)).containsExactly("COMBO_CREATE","COMBO_STATUS","COMBO_STATUS","COMBO_STATUS","COMBO_STATUS");
 }
 @Test void imagesMustBeReadyComboUploadsOfThisOwner()throws Exception{
  var books=books(2,1);
  for(var bad:List.of(image(staff.getId(),"READY","COMBO"),image(owner.getId(),"PENDING","COMBO"),image(owner.getId(),"READY","BANNER"))){
   var r=create(body("Ảnh",15000L,"HIDDEN",books,List.of(bad)));
   assertThat(r.statusCode()).as(r.body()).isEqualTo(409);assertThat(tree(r).path("error").asString()).isEqualTo("combo_image_unavailable");
  }
  UUID kept=image(),dropped=image();var c=created(body("Ảnh",15000L,"HIDDEN",books,List.of(kept,dropped)));
  var r=put(c,body("Ảnh",15000L,null,books,List.of(kept)));assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
  assertThat(jdbc.queryForObject("select expires_at between now()+interval '23 hours' and now()+interval '25 hours' from hero_banner_upload where media_id=?",Boolean.class,dropped)).isTrue();
  assertThat(jdbc.queryForObject("select expires_at='infinity' from hero_banner_upload where media_id=?",Boolean.class,kept)).isTrue();
  assertThat(jdbc.queryForList("select action from audit_event where target_type='COMBO' order by id",String.class)).containsExactly("COMBO_CREATE","COMBO_MEDIA");
  var other=created(body("Khác",null,"HIDDEN",List.of(),List.of()));
  var taken=put(other,body("Khác",null,null,List.of(),List.of(kept)));
  assertThat(taken.statusCode()).isEqualTo(409);assertThat(tree(taken).path("error").asString()).isEqualTo("combo_image_unavailable");
 }
 @Test void retiredComboGoesBackToHiddenWithEdits()throws Exception{
  var books=books(2,1);var c=created(body("Lưu trữ",15000L,"PUBLISHED",books,List.of(image())));
  c=tree(api.send("PATCH",ROOT+"/"+c.path("id").asString()+"/status",json(Map.of("version",c.path("version").asLong(),"status","RETIRED")),true));
  var b=body("Sửa rồi ẩn",16000L,"HIDDEN",books,List.of());b.put("version",c.path("version").asLong());
  var r=api.send("PUT",ROOT+"/"+c.path("id").asString(),json(b),true);
  assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
  assertThat(tree(r).path("status").asString()).isEqualTo("HIDDEN");assertThat(tree(r).path("name").asString()).isEqualTo("Sửa rồi ẩn");assertThat(tree(r).path("priceVnd").asLong()).isEqualTo(16000);
 }
 @Test void badIdsAreReportedTogether()throws Exception{
  var b=body("Sai mã",null,"HIDDEN",List.of(),List.of());
  b.put("topicIds",List.of("x"));b.put("bookCopyIds",List.of("1","y"));b.put("sourceComboId","z");
  var r=create(b);
  for(String f:List.of("topicIds","bookCopyIds","sourceComboId"))field(r,f);
  assertThat(jdbc.queryForObject("select count(*) from combo",Long.class)).isZero();
 }
 @Test void editWithoutBooksIsRejected()throws Exception{
  var books=books(2,1);var c=created(body("Giữ sách",null,"HIDDEN",books,List.of()));
  var b=body("Giữ sách",null,null,books,List.of());b.remove("bookCopyIds");
  field(put(c,b),"bookCopyIds");
  assertThat(get(c).path("books").size()).isEqualTo(2);
  var empty=put(c,body("Bỏ sách",null,null,List.of(),List.of()));
  assertThat(empty.statusCode()).as(empty.body()).isEqualTo(200);assertThat(tree(empty).path("books").size()).isZero();
 }
 @Test void editChangesStatusAndFieldsTogether()throws Exception{
  var books=books(2,1);var img=List.of(image());var c=created(body("Nháp",null,"HIDDEN",books,img));
  var r=put(c,body("Lên kệ",18000L,"PUBLISHED",books,img));
  assertThat(r.statusCode()).as(r.body()).isEqualTo(200);var p=tree(r);
  assertThat(p.path("status").asString()).isEqualTo("PUBLISHED");assertThat(p.path("name").asString()).isEqualTo("Lên kệ");assertThat(p.path("priceVnd").asLong()).isEqualTo(18000);
  assertThat(p.path("version").asLong()).isEqualTo(c.path("version").asLong()+1);
  assertThat(jdbc.queryForObject("select published_at is not null from combo where id=?",Boolean.class,c.path("id").asLong())).isTrue();
  assertThat(jdbc.queryForList("select action from audit_event where target_type='COMBO' order by id",String.class)).containsExactly("COMBO_CREATE","COMBO_STATUS","COMBO_UPDATE");
  field(put(p,body("Lên kệ",null,"PUBLISHED",books,img)),"priceVnd");
  assertThat(get(p).path("priceVnd").asLong()).isEqualTo(18000);
 }
 @Test void databaseRejectsBadImagePositionAndUploadPurpose()throws Exception{
  var c=created(body("Kiểm tra",null,"HIDDEN",List.of(),List.of()));long id=c.path("id").asLong();
  for(int bad:new int[]{-1,8}){UUID m=image();
   assertThatThrownBy(()->jdbc.update("insert into combo_image(combo_id,position,media_id) values(?,?,?)",id,bad,m)).as("position "+bad)
    .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class).hasMessageContaining("combo_image_position_check");
  }
  UUID m=image();jdbc.update("insert into combo_image(combo_id,position,media_id) values(?,7,?)",id,m);
  assertThatThrownBy(()->jdbc.update("update hero_banner_upload set purpose='OTHER' where media_id=?",m))
   .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class).hasMessageContaining("hero_banner_upload_purpose_check");
 }
 @Test void staleVersionIs409()throws Exception{
  var c=created(body("Cũ",null,"HIDDEN",List.of(),List.of()));
  var b=body("Mới",null,null,List.of(),List.of());b.put("version",7);
  var r=api.send("PUT",ROOT+"/"+c.path("id").asString(),json(b),true);
  assertThat(r.statusCode()).isEqualTo(409);assertThat(tree(r).path("error").asString()).isEqualTo("version_conflict");
  assertThat(tree(r).path("currentVersion").asLong()).isEqualTo(c.path("version").asLong());
  assertThat(api.send("PATCH",ROOT+"/"+c.path("id").asString()+"/status",json(Map.of("version",7,"status","RETIRED")),true).statusCode()).isEqualTo(409);
 }
 @Test void staffReadsButCannotWrite()throws Exception{
  long b=book("Đọc",1);var c=created(body("Xem",null,"HIDDEN",List.of(b),List.of()));
  var staffApi=client(staff.getEmail());
  for(String path:List.of(ROOT,ROOT+"/"+c.path("id").asString(),ROOT+"/books?ids="+b))
   assertThat(staffApi.send("GET",path,null,false).statusCode()).as(path).isEqualTo(200);
  assertThat(staffApi.send("POST",ROOT,json(body("X",null,"HIDDEN",List.of(),List.of())),true).statusCode()).isEqualTo(403);
  var edit=body("X",null,null,List.of(),List.of());edit.put("version",0);
  assertThat(staffApi.send("PUT",ROOT+"/"+c.path("id").asString(),json(edit),true).statusCode()).isEqualTo(403);
  assertThat(staffApi.send("PATCH",ROOT+"/"+c.path("id").asString()+"/status",json(Map.of("version",0,"status","RETIRED")),true).statusCode()).isEqualTo(403);
 }
 @Test void onlyTheOwnerLooksUpBooksInTheTrash()throws Exception{
  long b=book("Đã bỏ",1);jdbc.update("update book_copy set deleted_at=now() where id=?",b);
  assertThat(tree(client(staff.getEmail()).send("GET",ROOT+"/books?ids="+b,null,false)).size()).isZero();
  assertThat(tree(api.send("GET",ROOT+"/books?ids="+b,null,false)).get(0).path("trashed").asBoolean()).isTrue();
 }
 @Test void newTopicsMustBeActive()throws Exception{
  long on=jdbc.queryForObject("insert into topic(name,slug,active) values('Bật','bat',true) returning id",Long.class);
  long off=jdbc.queryForObject("insert into topic(name,slug,active) values('Tắt','tat',false) returning id",Long.class);
  var b=body("Chủ đề",null,"HIDDEN",List.of(),List.of());b.put("topicIds",List.of(String.valueOf(off)));field(create(b),"topicIds");
  b=body("Chủ đề",null,"HIDDEN",List.of(),List.of());b.put("topicIds",List.of(String.valueOf(on)));var c=created(b);
  jdbc.update("update topic set active=false where id=?",on);
  var keep=body("Chủ đề 2",null,null,List.of(),List.of());keep.put("topicIds",List.of(String.valueOf(on)));
  var r=put(c,keep);assertThat(r.statusCode()).as(r.body()).isEqualTo(200);
  assertThat(tree(r).path("topicIds").get(0).asString()).isEqualTo(String.valueOf(on));
 }
 @Test void deletingATopicTakesItOffCombos()throws Exception{
  long topic=jdbc.queryForObject("insert into topic(name,slug,active) values('Xóa','xoa',true) returning id",Long.class);
  var b=body("Có chủ đề",null,"HIDDEN",List.of(),List.of());b.put("topicIds",List.of(String.valueOf(topic)));var c=created(b);
  assertThat(api.send("DELETE","/api/v1/admin/topics/"+topic,null,true).statusCode()).isEqualTo(204);
  assertThat(get(c).path("topicIds").size()).isZero();
 }
 @Autowired javax.sql.DataSource data;
 /** Another save with the same requestId holds the photo row and commits while this one waits: still a replay, not a photo error. */
 @Test void replayRacingAnUnfinishedSaveStillAnswersAlreadySaved()throws Exception{
  var books=books(2,1);UUID img=image();var b=body("Đua",15000L,"PUBLISHED",books,List.of(img));
  long first;
  try(var other=data.getConnection()){
   other.setAutoCommit(false);
   try(var st=other.prepareStatement("insert into combo(code,name,status,request_id,created_by) values('CB-999999','Đua','HIDDEN',?::uuid,?) returning id")){
    st.setString(1,(String)b.get("requestId"));st.setLong(2,owner.getId());var rs=st.executeQuery();rs.next();first=rs.getLong(1);
   }
   try(var st=other.prepareStatement("update hero_banner_upload set expires_at='infinity' where media_id=?")){st.setObject(1,img);st.executeUpdate();}
   try(var st=other.prepareStatement("insert into combo_image(combo_id,position,media_id) values(?,0,?)")){st.setLong(1,first);st.setObject(2,img);st.executeUpdate();}
   var pending=java.util.concurrent.CompletableFuture.supplyAsync(()->{try{return create(b);}catch(Exception e){throw new IllegalStateException(e);}});
   Thread.sleep(700);
   assertThat(pending.isDone()).as("the replay waits on the unfinished save").isFalse();
   other.commit();
   var r=pending.get(30,java.util.concurrent.TimeUnit.SECONDS);
   assertThat(r.statusCode()).as(r.body()).isEqualTo(409);assertThat(tree(r).path("error").asString()).isEqualTo("combo_already_saved");
   assertThat(tree(r).path("fieldErrors").path("id").get(0).asString()).isEqualTo(String.valueOf(first));
  }
  assertThat(jdbc.queryForObject("select count(*) from combo",Long.class)).isEqualTo(1);
 }
}
