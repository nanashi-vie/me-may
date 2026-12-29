package vn.memay.support;
import java.net.URI;
import java.util.Properties;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
public final class PgTestData {
 /** Pre-hashed password for test fixtures ("test-password-123"), computed once per JVM. */
 public static final String TEST_PASSWORD_HASH = new BCryptPasswordEncoder(4).encode("test-password-123");
 public static String requireTestJdbcUrl(String value) {
  if(value==null || !value.startsWith("jdbc:postgresql://")) throw new IllegalArgumentException("TEST_DB_URL must name me_may_test");
  try { if(!"/me_may_test".equals(URI.create(value.substring(5)).getPath())) throw new IllegalArgumentException(); }
  catch(RuntimeException e){ throw new IllegalArgumentException("TEST_DB_URL must name me_may_test"); }
  return value;
 }
 public static JdbcTemplate jdbc(){ return jdbc("public"); }
 public static JdbcTemplate jdbc(String schema){
  var ds=new DriverManagerDataSource(requireTestJdbcUrl(System.getenv("TEST_DB_URL")),System.getenv("DB_USER"),System.getenv("DB_PASSWORD"));
  var props=new Properties(); props.setProperty("currentSchema",schema); ds.setConnectionProperties(props); return new JdbcTemplate(ds);
 }
 public static void clean(JdbcTemplate jdbc){
  if(!"me_may_test".equals(jdbc.queryForObject("select current_database()",String.class))) throw new IllegalStateException("Refusing non-test database");
  jdbc.execute("""
   DO $$
   DECLARE
    media_ids UUID[];
    t TEXT;
   BEGIN
    IF to_regclass('combo_image') IS NOT NULL THEN DELETE FROM combo_image; END IF;
    IF to_regclass('live_clip') IS NOT NULL THEN
     DELETE FROM live_state;
     INSERT INTO live_state(id) VALUES(1);
     DELETE FROM live_clip;
    END IF;
    IF to_regclass('home_feedback_item') IS NOT NULL THEN
     DELETE FROM home_feedback_item;
     UPDATE home_feedback_config SET version = 0;
    END IF;
    IF to_regclass('hero_banner_upload') IS NOT NULL THEN
     SELECT COALESCE(array_agg(media_id), ARRAY[]::UUID[]) INTO media_ids FROM hero_banner_upload;
     DELETE FROM hero_banner_item;
     DELETE FROM hero_banner_upload;
     IF cardinality(media_ids) > 0 THEN
      DELETE FROM image_job WHERE media_id = ANY(media_ids);
      DELETE FROM image_generation WHERE media_id = ANY(media_ids);
      DELETE FROM image_source_binding WHERE media_id = ANY(media_ids);
      DELETE FROM image_asset WHERE media_id = ANY(media_ids);
     END IF;
     UPDATE hero_banner_config SET version = 0;
    END IF;
    FOREACH t IN ARRAY ARRAY[
     'site_visit_daily','book_view_daily','order_action_notes','order_mutation_receipt','order_returns','order_shipments',
     'order_payments','order_reservation','order_items','order_lot','orders','combo_item','combo_topic','combo_age_group','combo','quick_note','customer',
     'flash_sale_campaign_item','flash_sale_campaign',
     'drive_image_batch_item','drive_image_batch','image_recovery_item',
     'image_recovery_operation','image_migration_rollback','image_migration_apply_item',
     'image_migration_apply_book','image_migration_apply','image_migration_receipt',
     'book_import_item','book_import_batch','temporary_media','upload_session',
     'audit_event','home_featured_item','book_media',
     'listing_feature','listing_topic','listing_collection','listing_age_group','book_variant',
     'listing','book_copy','book_storage_box','topic','collection'
    ] LOOP
     IF to_regclass(t) IS NOT NULL THEN
      EXECUTE 'DELETE FROM ' || quote_ident(t);
     END IF;
    END LOOP;
    IF to_regclass('home_featured_config') IS NOT NULL THEN
     UPDATE home_featured_config SET version = 0;
    END IF;
    IF to_regclass('owner_pin_credential') IS NOT NULL THEN DELETE FROM owner_pin_credential; END IF;
    IF to_regclass('attendance_month_note') IS NOT NULL THEN DELETE FROM attendance_month_note; END IF;
    DELETE FROM admin_user;
   END $$;
   """);
 }
}
