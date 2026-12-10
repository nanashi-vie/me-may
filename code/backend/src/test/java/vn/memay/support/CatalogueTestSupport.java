package vn.memay.support;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.*;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.memay.auth.*;
import vn.memay.catalogue.*;
import java.util.*;
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={"spring.profiles.active=test","server.servlet.session.cookie.secure=false","CONTACT_ZALO_HOTLINE_URL=","CONTACT_ZALO_GROUP_URL=","memay.media.drive-batch.initial-delay-ms=3600000","memay.media.migration.initial-delay-ms=3600000","memay.media.migration.apply-delay-ms=3600000", "memay.media.recovery.poll-delay-ms=3600000"})
public abstract class CatalogueTestSupport {
 @DynamicPropertySource static void db(DynamicPropertyRegistry p){p.add("spring.datasource.url",()->PgTestData.requireTestJdbcUrl(System.getenv("TEST_DB_URL")));}
 @Autowired protected JdbcTemplate jdbc; @Autowired protected AdminUserRepository users; @Autowired protected BookCommandService commands; @Autowired protected BookQueryService queries;
 protected AdminUser owner,staff;
 /** PIN chủ of {@link #owner}; every move to the trash and every purge needs it. */
 public static final String OWNER_PIN="246810";
 private static final String OWNER_PIN_HASH=new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(4).encode(OWNER_PIN);
 @BeforeEach void catalogueSetup(){PgTestData.clean(jdbc);var hash=PgTestData.TEST_PASSWORD_HASH;owner=users.save(new AdminUser("owner@catalogue.test",hash,AdminUser.Role.OWNER));staff=users.save(new AdminUser("staff@catalogue.test",hash,AdminUser.Role.STAFF));jdbc.update("insert into owner_pin_credential(admin_user_id,pin_hash) values(?,?)",owner.getId(),OWNER_PIN_HASH);}
 protected BookDtos.BookDetail seed(AdminUser actor,BookDtos.BookWrite w){return BookTestData.seed(jdbc,queries,actor,w);}
 protected BookDtos.BookDetail update(long id,long version,AdminUser actor,BookDtos.BookWrite w){return commands.update(id,version,actor,BookFixtures.variants(w,queries.detail(id,owner).variants()));}
 protected BookDtos.BookDetail ready(){
  var b=seed(owner,BookFixtures.write("Real book","PICTURE_BOOK","HARDCOVER",10000L,null,null,List.of("AGE_4_6"),List.of()));
  for(String role:List.of("FRONT","BACK","INSIDE_1"))jdbc.update("insert into book_media(id,book_copy_id,role,state,storage_public_id,alt) values (?, ?,?,'ACTIVE',?,?)",UUID.randomUUID(),Long.parseLong(b.id()),role,"test/"+UUID.randomUUID(),role);
  return b;
 }
}
