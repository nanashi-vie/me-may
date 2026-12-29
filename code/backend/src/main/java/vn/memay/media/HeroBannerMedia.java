package vn.memay.media;

import java.io.*;
import java.nio.file.Path;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.*;
import vn.memay.auth.AdminUser;
import vn.memay.common.AdminApiException;

@Service
@ConditionalOnProperty(prefix="memay.media.local",name="enabled",havingValue="true")
public class HeroBannerMedia {
 public record Upload(UUID id,UUID jobId,String status,String previewUrl,String errorCode){}
 /**
  * The path is the part of the admin address that the uploads of this kind have. An owner may have that many
  * unsaved uploads at a time: feedback has the longest list, and a list found unmasked is uploaded once more.
  */
 public enum Purpose{
  BANNER("hero-banners",30),COMBO("combos",30),LIVE("live",0),FEEDBACK("home-feedback",60);
  private final String path;
  private final int drafts;
  Purpose(String path,int drafts){this.path=path;this.drafts=drafts;}
 }
 /** The body is the file itself: Spring streams it and answers Range and If-None-Match. */
 public record Content(Resource body,String mime,String etag){}
 /** A clip on disk that no row points to yet. */
 public record StagedLive(UUID inputId,String key,String sha256){}
 private static final RowMapper<ImageTypes.Variant> VARIANT=(r,n)->new ImageTypes.Variant(r.getString("name"),r.getString("storage_key"),r.getString("mime"),r.getInt("width"),r.getInt("height"),r.getLong("bytes"),r.getString("sha256"));
 private final LocalImageStore store;
 private final JdbcTemplate jdbc;
 private final ImageJobRepository jobs;
 private final UploadLimiter limiter;
 private final MediaRecoveryMode mode;
 public HeroBannerMedia(@Value("${memay.media.local.root}") String root,JdbcTemplate jdbc,ImageJobRepository jobs,UploadLimiter limiter,MediaRecoveryMode mode){
  this.store=new LocalImageStore(Path.of(root).resolve("banners"));this.jdbc=jdbc;this.jobs=jobs;this.limiter=limiter;this.mode=mode;
 }
 LocalImageStore store(){return store;}
 private void owner(AdminUser a,boolean lock){
  if(a==null||a.getRole()!=AdminUser.Role.OWNER||!a.isActive())throw new AdminApiException(403,"forbidden");
  if(lock&&jdbc.queryForList("select id from admin_user where id=? and role='OWNER' and active=true for update",Long.class,a.getId()).isEmpty())throw new AdminApiException(403,"forbidden");
 }
 @Transactional public Upload upload(AdminUser a,UUID requestKey,InputStream input){return upload(a,requestKey,input,Purpose.BANNER);}
 @Transactional public Upload upload(AdminUser a,UUID requestKey,InputStream input,Purpose purpose){
  mode.requireActive();owner(a,true);if(requestKey==null)throw AdminApiException.field("requestKey","Required");
  try(var limit=limiter.acquire(a.getId())){
   UUID inputId=UUID.randomUUID();LocalImageStore.StagedInput staged;
   try{staged=store.stage(inputId,input);}catch(IOException e){throw new AdminApiException(422,"invalid_image_input");}
   discardUnlessCommitted(inputId);
   return status(a,register(a,requestKey,inputId,"banners/"+staged.key(),staged.sha256(),purpose));
  }
 }
 /** Reads the whole body before any transaction starts: a slow upload must not hold row locks. */
 public StagedLive stageLive(AdminUser owner,InputStream body){
  mode.requireActive();owner(owner,false);
  try(var limit=limiter.acquire(owner.getId())){
   UUID inputId=UUID.randomUUID();
   var staged=store.stage(inputId,body,LocalImageStore.MAX_LIVE_BYTES);
   return new StagedLive(inputId,"banners/"+staged.key(),staged.sha256());
  }
  catch(LocalImageStore.InputTooLargeException e){throw new AdminApiException(413,"live_clip_too_large");}
  catch(IOException e){throw new AdminApiException(422,"invalid_image_input");}
 }
 /** Call first in the transaction that registers the clip, so that any failure after it also drops the file. */
 public void discardUnlessCommitted(StagedLive staged){discardUnlessCommitted(staged.inputId());}
 @Transactional(propagation=Propagation.MANDATORY) public UUID registerLive(AdminUser owner,UUID requestKey,StagedLive staged){
  owner(owner,true);if(requestKey==null)throw AdminApiException.field("requestKey","Required");
  return register(owner,requestKey,staged.inputId(),staged.key(),staged.sha256(),Purpose.LIVE);
 }
 private void discardUnlessCommitted(UUID inputId){
  TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){public void afterCompletion(int status){if(status!=STATUS_COMMITTED)discard(inputId);}});
 }
 /** Records a staged file and queues its job. The same key and file again drops the new copy and returns the first media id. */
 private UUID register(AdminUser a,UUID requestKey,UUID inputId,String key,String sha256,Purpose purpose){
  boolean live=purpose==Purpose.LIVE;
  var old=jdbc.queryForList("select media_id,sha256,purpose,expires_at<=clock_timestamp() expired from hero_banner_upload where owner_id=? and request_key=?",a.getId(),requestKey);
  if(!old.isEmpty()){
   var first=old.getFirst();discard(inputId);
   if(!purpose.name().equals(first.get("purpose"))||!sha256.equals(first.get("sha256"))||live&&(Boolean)first.get("expired"))throw new AdminApiException(409,"request_key_reused");
   return (UUID)first.get("media_id");
  }
  // A live clip is published at once, so it never counts as a draft.
  if(!live){
   int drafts=jdbc.queryForObject("select count(*) from hero_banner_upload where owner_id=? and purpose=? and published_at is null and expires_at>clock_timestamp() and expires_at<>'infinity'",Integer.class,a.getId(),purpose.name());
   if(drafts>=purpose.drafts)throw new AdminApiException(429,"banner_draft_limit");
  }
  String recipe=live?LocalImageStore.LIVE_RECIPE:"hero-v1";
  if(!Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from image_recipe where version=?)",Boolean.class,recipe)))throw new AdminApiException(503,live?"live_recipe_unavailable":"banner_recipe_unavailable");
  UUID media=UUID.randomUUID(),generation=UUID.randomUUID();
  UUID job=jobs.enqueue(media,generation,ImageTypes.JobKind.PROCESS,key,recipe,"hero:"+a.getId()+":"+requestKey,10);
  jobs.registerOriginalHash(generation,sha256);
  jdbc.update("insert into hero_banner_upload(media_id,generation_id,job_id,owner_id,request_key,input_key,sha256,purpose) values(?,?,?,?,?,?,?,?)",media,generation,job,a.getId(),requestKey,key,sha256,purpose.name());
  if(live)jdbc.update("update hero_banner_upload set published_at=clock_timestamp(),expires_at='infinity' where media_id=?",media);
  return media;
 }
 /** The next cleanup removes the files. Take the clip out of live_clip first: cleanup keeps every listed clip. */
 public void retireLive(UUID mediaId){jdbc.update("update hero_banner_upload set expires_at=clock_timestamp() where media_id=? and purpose='LIVE'",mediaId);}
 private void discard(UUID id){try{store.discardStaging(id);}catch(IOException ignored){/* Unreferenced staging is swept later. */}}
 @Transactional(readOnly=true) public Upload status(AdminUser a,UUID id){
  owner(a,false);var rows=jdbc.queryForList("select u.*,j.status,j.error_code from hero_banner_upload u join image_job j on j.id=u.job_id where u.media_id=? and u.purpose<>'LIVE' and u.expires_at>clock_timestamp()",id);
  if(rows.isEmpty())throw new AdminApiException(404,"banner_not_found");var r=rows.getFirst();
  if(((Number)r.get("owner_id")).longValue()!=a.getId()&&r.get("published_at")==null)throw new AdminApiException(403,"forbidden");
  return new Upload(id,(UUID)r.get("job_id"),(String)r.get("status"),"/api/v1/admin/"+Purpose.valueOf((String)r.get("purpose")).path+"/uploads/"+id+"/content",(String)r.get("error_code"));
 }
 /** Takes the clip row, so call it before lockUpload: a deletion also takes the clip first and its upload second. */
 void recordSound(UUID mediaId,boolean sound){jdbc.update("update live_clip set has_sound=? where media_id=?",sound,mediaId);}
 boolean lockUpload(UUID media,UUID generation){return !jdbc.queryForList("select media_id from hero_banner_upload where media_id=? and generation_id=? and expires_at>clock_timestamp() for update",UUID.class,media,generation).isEmpty();}
 @Transactional(readOnly=true) public Content content(AdminUser actor,UUID id,int size,String format,boolean privatePreview){
  if(!Set.of(800,1600,3200).contains(size)||!Set.of("jpg","webp").contains(format))throw new AdminApiException(400,"invalid_banner_variant");
  if(privatePreview)status(actor,id);
  String mime=format.equals("jpg")?"image/jpeg":"image/webp";
  var variants=jdbc.query("select v.* from hero_banner_upload u join image_job j on j.id=u.job_id join image_variant v on v.generation_id=u.generation_id where u.media_id=? and j.status='READY' and u.expires_at>clock_timestamp() and (? or (u.published_at is not null and u.purpose='BANNER')) and v.name=? and v.mime=?",VARIANT,id,privatePreview,Integer.toString(size),mime);
  return read(id,variants,"banner_not_found");
 }
 // No permission check by design: the caller (combo service or controller) decides who may read.
 @Transactional(readOnly=true) public Content attached(UUID id,int size,String format){
  if(!Set.of(800,1600,3200).contains(size)||!Set.of("jpg","webp").contains(format))throw new AdminApiException(400,"invalid_banner_variant");
  String mime=format.equals("jpg")?"image/jpeg":"image/webp";
  var variants=jdbc.query("select v.* from combo_image c join hero_banner_upload u on u.media_id=c.media_id join image_job j on j.id=u.job_id join image_variant v on v.generation_id=u.generation_id where c.media_id=? and j.status='READY' and v.name=? and v.mime=?",VARIANT,id,Integer.toString(size),mime);
  return read(id,variants,"combo_image_not_found");
 }
 /** For visitors: only a photo that is in the list and not hidden. The largest file is never asked for. */
 @Transactional(readOnly=true) public Content feedback(UUID id,int size,String format){
  if(!Set.of(800,1600).contains(size)||!Set.of("jpg","webp").contains(format))throw new AdminApiException(400,"invalid_feedback_variant");
  String mime=format.equals("jpg")?"image/jpeg":"image/webp";
  var variants=jdbc.query("select v.* from home_feedback_item f join hero_banner_upload u on u.media_id=f.media_id join image_job j on j.id=u.job_id join image_variant v on v.generation_id=u.generation_id where f.media_id=? and f.visible and j.status='READY' and v.name=? and v.mime=?",VARIANT,id,Integer.toString(size),mime);
  return read(id,variants,"feedback_not_found");
 }
 /** The clip or its poster, for visitors and for the admin preview: the caller decides who may read. */
 @Transactional(readOnly=true) public Content liveContent(UUID mediaId,boolean video){
  var variants=jdbc.query("select v.* from live_clip c join hero_banner_upload u on u.media_id=c.media_id join image_job j on j.id=u.job_id join image_variant v on v.generation_id=u.generation_id where c.media_id=? and j.status='READY' and v.name='640' and v.mime=?",VARIANT,mediaId,video?"video/mp4":"image/jpeg");
  return read(mediaId,variants,"live_clip_not_found");
 }
 private Content read(UUID id,List<ImageTypes.Variant> variants,String missing){
  if(variants.isEmpty())throw new AdminApiException(404,missing);
  var v=variants.getFirst();
  try{return new Content(new FileSystemResource(store.verifiedVariant(id,v)),v.mime(),"\""+v.sha256()+"\"");}catch(IOException e){throw new AdminApiException(404,missing);}
 }
 @org.springframework.scheduling.annotation.Scheduled(fixedDelayString="${memay.media.banners.cleanup-delay-ms:3600000}")
 @Transactional public void cleanup(){
  if(mode.isolated())return;
  jdbc.queryForObject("select id from hero_banner_config where id=1 for update",Integer.class);
  var expired=jdbc.queryForList("select u.* from hero_banner_upload u join image_job j on j.id=u.job_id where u.expires_at<=clock_timestamp() and not exists(select 1 from hero_banner_item i where i.media_id=u.media_id) and not exists(select 1 from combo_image c where c.media_id=u.media_id) and not exists(select 1 from live_clip l where l.media_id=u.media_id) and not exists(select 1 from home_feedback_item f where f.media_id=u.media_id) and not(j.status='PROCESSING' and j.lease_until>clock_timestamp()) limit 100 for update of j,u skip locked");
  for(var r:expired){
   UUID id=(UUID)r.get("media_id"),generation=(UUID)r.get("generation_id");
   try{store.discardGeneration(id,generation);store.discardStaging(UUID.fromString(((String)r.get("input_key")).split("/")[2]));}catch(IOException e){throw new IllegalStateException("banner_cleanup_deferred",e);}
   jdbc.update("delete from hero_banner_upload where media_id=?",id);jdbc.update("delete from image_job where media_id=?",id);jdbc.update("delete from image_generation where media_id=?",id);jdbc.update("delete from image_asset where media_id=?",id);
  }
  try{for(var id:store.stagingBefore(java.time.Instant.now().minusSeconds(86400))){
   boolean referenced=Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from hero_banner_upload where input_key=?) or exists(select 1 from image_job where lease_token=? and status='PROCESSING' and lease_until>clock_timestamp())",Boolean.class,"banners/staging/"+id+"/input",id));
   if(!referenced)store.discardStaging(id);
  }}catch(IOException e){throw new IllegalStateException("banner_cleanup_deferred",e);}
 }
}
