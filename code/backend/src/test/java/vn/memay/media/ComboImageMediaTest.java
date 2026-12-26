package vn.memay.media;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.*;
import org.springframework.test.context.*;
import vn.memay.support.*;
import java.nio.file.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static vn.memay.support.AdminHttpClient.*;
@TestPropertySource(properties={"memay.media.local.enabled=true","memay.media.local.nginx-origin=http://localhost:59999"})
class ComboImageMediaTest extends CatalogueTestSupport {
 @TempDir static Path root;
 @DynamicPropertySource static void props(DynamicPropertyRegistry p){p.add("memay.media.local.root",()->{try{return root.toRealPath().toString();}catch(java.io.IOException e){throw new java.io.UncheckedIOException(e);}});}
 @Value("${local.server.port}") int port;
 @Autowired ImageJobService worker;
 @Autowired HeroBannerMedia media;
 private AdminHttpClient api(String email)throws Exception{var a=new AdminHttpClient(port);a.login(email);return a;}
 private java.net.http.HttpResponse<String> upload(AdminHttpClient a,UUID key)throws Exception{return a.multipart("/api/v1/admin/combos/uploads","combo.jpg",ImageValidatorTest.image("jpeg"),Map.of("requestKey",key.toString()),true);}
 private UUID uploaded(AdminHttpClient a)throws Exception{var r=upload(a,UUID.randomUUID());assertThat(r.statusCode()).as(r.body()).isEqualTo(202);return UUID.fromString(tree(r).path("id").asString());}
 private long combo(){
  jdbc.update("insert into combo(code,name,status,request_id,created_by) values('CB-'||nextval('combo_code_seq'),'Fixture','HIDDEN',gen_random_uuid(),?)",owner.getId());
  return jdbc.queryForObject("select max(id) from combo",Long.class);
 }
 private void attach(long combo,int position,UUID media){
  jdbc.update("update hero_banner_upload set expires_at='infinity' where media_id=?",media);
  jdbc.update("insert into combo_image(combo_id,position,media_id) values(?,?,?)",combo,position,media);
 }
 @BeforeEach void recipe(){jdbc.update("insert into image_recipe values('hero-v1','fixture','{}') on conflict do nothing");}
 @Test void comboUploadIsReadyAfterTheWorkerAndPrivate()throws Exception{
  var a=api(owner.getEmail());var r=upload(a,UUID.randomUUID());assertThat(r.statusCode()).as(r.body()).isEqualTo(202);
  String id=tree(r).path("id").asString();
  assertThat(tree(r).path("previewUrl").asString()).isEqualTo("/api/v1/admin/combos/uploads/"+id+"/content");
  finish();
  assertThat(tree(a.send("GET","/api/v1/admin/combos/uploads/"+id,null,false)).path("status").asString()).isEqualTo("READY");
  assertThat(a.download("/api/v1/admin/combos/uploads/"+id+"/content").statusCode()).isEqualTo(200);
  assertThat(new AdminHttpClient(port).download("/api/v1/hero-banners/"+id+"/content?size=800&format=jpg").statusCode()).isEqualTo(404);
  assertThat(upload(api(staff.getEmail()),UUID.randomUUID()).statusCode()).isEqualTo(403);
  assertThat(api(staff.getEmail()).send("GET","/api/v1/admin/combos/uploads/"+id,null,false).statusCode()).isEqualTo(403);
 }
 @Test void bannerCannotUseAComboImage()throws Exception{
  var a=api(owner.getEmail());UUID id=uploaded(a);finish();
  var put=a.send("PUT","/api/v1/admin/hero-banners",json(Map.of("version",0,"banners",List.of(Map.of("id",id,"alt","X")))),true);
  assertThat(put.statusCode()).isEqualTo(409);assertThat(put.body()).contains("banner_not_available");
 }
 @Test void comboUploadNeverServedPubliclyAndKeyIsNotSharedWithBanners()throws Exception{
  var a=api(owner.getEmail());var key=UUID.randomUUID();var r=upload(a,key);UUID id=UUID.fromString(tree(r).path("id").asString());finish();
  jdbc.update("update hero_banner_upload set published_at=now() where media_id=?",id);
  assertThat(new AdminHttpClient(port).download("/api/v1/hero-banners/"+id+"/content?size=800&format=jpg").statusCode()).isEqualTo(404);
  var same=a.multipart("/api/v1/admin/hero-banners/uploads","b.jpg",ImageValidatorTest.image("jpeg"),Map.of("requestKey",key.toString()),true);
  assertThat(same.statusCode()).isEqualTo(409);assertThat(tree(same).toString()).contains("request_key_reused");
 }
 @Test void cleanupKeepsAttachedComboImages()throws Exception{
  var a=api(owner.getEmail());UUID kept=uploaded(a),gone=uploaded(a);long c=combo();
  jdbc.update("insert into combo_image(combo_id,position,media_id) values(?,0,?)",c,kept);
  jdbc.update("update hero_banner_upload set expires_at=now()-interval '1 minute' where media_id in(?,?)",kept,gone);
  var l=worker.claim().orElseThrow();worker.fail(l.jobId(),l.token(),"invalid_image",false);l=worker.claim().orElseThrow();worker.fail(l.jobId(),l.token(),"invalid_image",false);
  media.cleanup();
  assertThat(jdbc.queryForList("select media_id from hero_banner_upload",UUID.class)).containsExactly(kept);
 }
 @Test void attachedImagesDoNotFillTheDraftLimit()throws Exception{
  var a=api(owner.getEmail());
  for(int c=0;c<4;c++){long id=combo();for(int i=0;i<8&&c*8+i<30;i++)attach(id,i,uploaded(a));}
  assertThat(jdbc.queryForObject("select count(*) from combo_image",Integer.class)).isEqualTo(30);
  for(int i=0;i<30;i++)uploaded(a);
  assertThat(upload(a,UUID.randomUUID()).statusCode()).isEqualTo(429);
 }
 @Test void attachedReadsOnlyComboImagesWithoutPermissionCheck()throws Exception{
  var a=api(owner.getEmail());UUID id=uploaded(a);finish();
  assertThatThrownBy(()->media.attached(id,800,"jpg")).hasMessageContaining("combo_image_not_found");
  attach(combo(),0,id);
  assertThat(media.attached(id,800,"jpg").body().isFile()).isTrue();
 }
 @Test void adminReadsSavedComboImagesForOwnerAndStaff()throws Exception{
  var a=api(owner.getEmail());UUID saved=uploaded(a);finish();UUID loose=uploaded(a);finish();
  attach(combo(),0,saved);
  for(var c:List.of(a,api(staff.getEmail())))assertThat(c.download("/api/v1/admin/combos/images/"+saved+"/content").statusCode()).isEqualTo(200);
  assertThat(a.download("/api/v1/admin/combos/images/"+loose+"/content").statusCode()).isEqualTo(404);
  assertThat(new AdminHttpClient(port).download("/api/v1/admin/combos/images/"+saved+"/content").statusCode()).isIn(401,403);
 }
 @Test void publicComboImageIsCachedAndRevalidated()throws Exception{
  var a=api(owner.getEmail());UUID id=uploaded(a);finish();long c=combo();attach(c,0,id);
  String code=jdbc.queryForObject("select code from combo where id=?",String.class,c);
  var anon=new AdminHttpClient(port);String path="/api/v1/combos/"+code+"/images/"+id+"/content?size=800&format=jpg";
  assertThat(anon.download(path).statusCode()).isEqualTo(404);
  jdbc.update("update combo set status='PUBLISHED' where id=?",c);
  var ok=anon.download(path);
  assertThat(ok.statusCode()).isEqualTo(200);assertThat(ok.body()).isNotEmpty();
  assertThat(ok.headers().firstValue("cache-control")).hasValue("public, max-age=86400, immutable");
  String tag=ok.headers().firstValue("etag").orElseThrow();
  var req=java.net.http.HttpRequest.newBuilder(java.net.URI.create("http://127.0.0.1:"+port+path)).header("If-None-Match",tag).GET().build();
  var again=java.net.http.HttpClient.newHttpClient().send(req,java.net.http.HttpResponse.BodyHandlers.ofByteArray());
  assertThat(again.statusCode()).isEqualTo(304);assertThat(again.headers().firstValue("cache-control")).hasValue("public, max-age=86400, immutable");
 }
 private void finish()throws Exception{
  var lease=worker.claim().orElseThrow();
  String script="import {runJob} from './src/index.mjs'; const j=JSON.parse(process.argv[2]); await runJob({complete:async(_,m)=>process.stdout.write(JSON.stringify(m)),fail:async(_,c)=>{throw Error(c)}},process.argv[1],j);";
  var out=Files.createTempFile(root,"w-out-",".log");var err=Files.createTempFile(root,"w-err-",".log");
  var p=new ProcessBuilder("node","--input-type=module","-e",script,root.toRealPath().toString(),json(lease)).directory(Path.of("../image-worker").toFile()).redirectOutput(out.toFile()).redirectError(err.toFile()).start();
  assertThat(p.waitFor(210,java.util.concurrent.TimeUnit.SECONDS)).isTrue();
  assertThat(p.exitValue()).as(Files.readString(err)).isZero();
  worker.complete(lease.jobId(),lease.token(),JSON.readValue(Files.readString(out),ImageTypes.Manifest.class));
  Files.deleteIfExists(out);Files.deleteIfExists(err);
 }
}
