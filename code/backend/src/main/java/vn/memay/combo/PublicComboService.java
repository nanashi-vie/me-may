package vn.memay.combo;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.memay.catalogue.*;
import vn.memay.catalogue.PublicCatalogueDtos.Media;
import vn.memay.common.AdminApiException;
import java.util.*;
import java.util.stream.Collectors;
import static vn.memay.combo.ComboQueryService.marks;
/** Customer combos (spec COMBO §6, §7.2). Only fields safe to show: no stock, version, audit or "sold out" state. */
@Service
@Transactional(readOnly=true)
public class PublicComboService {
 public record ComboImage(String id,String src,String srcset,int width,int height){}
 public record ComboCard(String code,String urlSlug,String name,int itemCount,long priceVnd,Long referenceVnd,Long savingVnd,ComboImage cover){}
 /** Only the title is set for a book that is not on sale to the public. */
 public record ComboPageBook(String title,String bookCode,String urlSlug,Long priceMinVnd,Long priceMaxVnd,Long salePriceVnd,Media cover){}
 public record ComboDetail(ComboCard combo,Long referenceVnd,String description,List<ComboImage> images,List<ComboPageBook> books,List<ComboCard> related){}
 /** Shown on the list and related blocks: published and every book still sellable. */
 private static final String LIVE="c.status='PUBLISHED' and "+ComboQueryService.IN_STOCK;
 private static final String CARDS="select c.id,c.code,c.name,c.description,c.price_vnd,(select count(*) from combo_item ci where ci.combo_id=c.id) item_count from combo c where ";
 private static final int PAGE=20,RELATED=6;
 private final JdbcTemplate jdbc;private final ComboQueryService query;private final PublicCatalogueService catalogue;
 public PublicComboService(JdbcTemplate jdbc,ComboQueryService query,@org.springframework.context.annotation.Lazy PublicCatalogueService catalogue){this.jdbc=jdbc;this.query=query;this.catalogue=catalogue;}

 public BookDtos.Page<ComboCard> list(int page){
  BookQueryService.page(page,PAGE);
  long total=jdbc.queryForObject("select count(*) from combo c where "+LIVE,Long.class);
  var items=cards(CARDS+LIVE+" order by c.published_at desc,c.id desc limit ? offset ?",PAGE,(long)page*PAGE);
  return new BookDtos.Page<>(items,page,PAGE,total,(int)((total+PAGE-1)/PAGE));
 }

 /** A published combo by code, any case; sold-out ones stay open. */
 public ComboDetail detail(String code){
  var rows=jdbc.queryForList("select id from combo where upper(code)=upper(?) and status='PUBLISHED'",Long.class,code);
  if(rows.isEmpty())throw new AdminApiException(404,"not_found");
  long id=rows.getFirst();
  var card=cards(CARDS+"c.id=?",id).getFirst();
  var row=jdbc.queryForMap("select description from combo where id=?",id);
  var related=cards(CARDS+LIVE+" and c.id<>? and exists(select 1 from combo_topic t join combo_topic m on m.topic_id=t.topic_id where t.combo_id=c.id and m.combo_id=?) order by c.published_at desc,c.id desc limit ?",id,id,RELATED);
  return new ComboDetail(card,card.referenceVnd(),(String)row.get("description"),images(Map.of(id,card.code())).getOrDefault(id,List.of()),pageBooks(id),related);
 }

 /** Combos on sale that hold this book, for its own page. */
 public List<ComboCard> containing(long bookCopyId){
  return cards(CARDS+LIVE+" and exists(select 1 from combo_item i where i.combo_id=c.id and i.book_copy_id=?) order by c.published_at desc,c.id desc limit ?",bookCopyId,RELATED);
 }

 /** True when the media is a photo of this published combo; the image endpoint serves nothing else. */
 public boolean servesImage(String code,UUID mediaId){
  return Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from combo c join combo_image i on i.combo_id=c.id where upper(c.code)=upper(?) and c.status='PUBLISHED' and i.media_id=?)",Boolean.class,code,mediaId));
 }

 private List<ComboCard> cards(String sql,Object... args){
  var rows=jdbc.queryForList(sql,args);if(rows.isEmpty())return List.of();
  var ids=rows.stream().map(r->((Number)r.get("id")).longValue()).toList();
  var codes=new HashMap<Long,String>();rows.forEach(r->codes.put(((Number)r.get("id")).longValue(),(String)r.get("code")));
  var items=new HashMap<Long,List<Long>>();
  jdbc.query("select combo_id,book_copy_id from combo_item where combo_id in ("+marks(ids.size())+") order by combo_id,position",rs->{items.computeIfAbsent(rs.getLong(1),k->new ArrayList<>()).add(rs.getLong(2));},ids.toArray());
  /* A book that is not on sale to the public has no price here: otherwise the total would reveal it (spec §5.3). */
  var refs=query.books(items.values().stream().flatMap(List::stream).distinct().toList(),null,null).stream().filter(b->"PUBLISHED".equals(b.publication())&&!b.trashed()).collect(Collectors.toMap(b->Long.parseLong(b.bookCopyId()),ComboDtos.ComboBook::referenceVnd,(a,b)->a));
  var images=images(codes);
  var out=new ArrayList<ComboCard>();
  for(var r:rows){
   long id=((Number)r.get("id")).longValue(),price=((Number)r.get("price_vnd")).longValue();String code=(String)r.get("code");
   var list=items.getOrDefault(id,List.of());
   Long reference=list.stream().allMatch(refs::containsKey)?ComboPricing.reference(list.stream().map(refs::get).toList()):null;
   var cover=images.getOrDefault(id,List.of());
   out.add(new ComboCard(code,BookUrls.slug((String)r.get("name"),code),(String)r.get("name"),((Number)r.get("item_count")).intValue(),price,reference,ComboPricing.saving(reference,price),cover.isEmpty()?null:cover.getFirst()));
  }
  return out;
 }

 /** Photos per combo in order; the size comes from the stored 1600px variant. */
 private Map<Long,List<ComboImage>> images(Map<Long,String> codes){
  var out=new HashMap<Long,List<ComboImage>>();
  jdbc.query("select i.combo_id,i.media_id,v.width,v.height from combo_image i join hero_banner_upload u on u.media_id=i.media_id left join image_variant v on v.generation_id=u.generation_id and v.name='1600' and v.mime='image/webp' where i.combo_id in ("+marks(codes.size())+") order by i.combo_id,i.position",rs->{
   long combo=rs.getLong(1);UUID media=rs.getObject(2,UUID.class);String path="/api/v1/combos/"+codes.get(combo)+"/images/"+media+"/content";
   int w=rs.getInt(3),h=rs.getInt(4);
   out.computeIfAbsent(combo,k->new ArrayList<>()).add(new ComboImage(media.toString(),path+"?size=1600&format=webp",path+"?size=800&format=webp 800w, "+path+"?size=1600&format=webp 1600w, "+path+"?size=3200&format=webp 3200w",w>0?w:1600,h>0?h:1600));
  },codes.keySet().toArray());
  return out;
 }

 private List<ComboPageBook> pageBooks(long combo){
  var books=query.books(jdbc.queryForList("select book_copy_id from combo_item where combo_id=? order by position",Long.class,combo),combo,null);
  var open=books.stream().filter(b->"PUBLISHED".equals(b.publication())&&!b.trashed()).map(b->Long.parseLong(b.bookCopyId())).toList();
  var slugs=new HashMap<Long,String>();
  if(!open.isEmpty())jdbc.query("select book_copy_id,slug from listing where publication_status='PUBLISHED' and book_copy_id in ("+marks(open.size())+")",rs->{slugs.put(rs.getLong(1),rs.getString(2));},open.toArray());
  var shown=catalogue.bySlugs(new ArrayList<>(slugs.values())).stream().collect(Collectors.toMap(b->Long.parseLong(b.id()),b->b));
  var out=new ArrayList<ComboPageBook>();
  for(var b:books){
   var book=shown.get(Long.parseLong(b.bookCopyId()));
   if(book==null){out.add(new ComboPageBook(b.title(),null,null,null,null,null,null));continue;}
   out.add(new ComboPageBook(book.title(),book.bookCode(),book.urlSlug(),book.priceMinVnd(),book.priceMaxVnd(),book.salePriceVnd(),book.media().stream().filter(m->"FRONT".equals(m.role())).findFirst().orElse(null)));
  }
  return out;
 }
}
