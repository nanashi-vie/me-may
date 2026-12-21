package vn.memay.audit;

import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.util.*;
import vn.memay.auth.AdminUser;

@Service
public class AuditService {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final Clock clock;
    private final vn.memay.cache.PublicCacheInvalidation publicCache;

    public AuditService(JdbcTemplate jdbc, ObjectMapper mapper, Clock clock, vn.memay.cache.PublicCacheInvalidation publicCache) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.clock = clock;
        this.publicCache = publicCache;
    }

    private static final Set<String> FIELDS = Set.of("bookCode", "title", "isbn", "publisher", "author", "language",
            "binding", "conditionGrade", "conditionNote", "priceMinVnd", "priceMaxVnd", "weightG", "description",
            "categoryCode", "ageGroups",
            "readingLevel", "readingVideoUrl", "collectionIds", "topicIds", "publication", "availability", "media", "variants",
            "features", "totalStock", "internalNote", "unitPricePerKgVnd", "pricePerKgVnd", "storageBoxNumber",
            "confirmedActualCopy", "name", "slug", "coverBookCopyId", "coverBookCode", "sortOrder", "active", "featuredOnHome", "bookCodes", "matchedCount", "updatedCount", "enabled", "startsAt", "endsAt", "items", "shelves", "source", "orderCode", "importBatchId", "deletedAt",
            "code", "priceVnd", "status", "bookCopyIds", "mediaIds", "sourceComboId");

    public Map<String, Object> snapshot(Object value) {
        var result = new LinkedHashMap<String, Object>();
        if (value != null) {
            Map<?, ?> raw = mapper.convertValue(value, Map.class);
            raw.forEach((key, v) -> {
                if (FIELDS.contains(key.toString()))
                    result.put(key.toString(), v);
            });
        }
        return result;
    }

    public void record(AdminUser actor, String targetType, long targetId, String action, Map before, Map after,
            long version) {
        Map<String, Object> a = new LinkedHashMap<>(), b = new LinkedHashMap<>();
        for (String key : FIELDS)
            if (!Objects.equals(before.get(key), after.get(key))) {
                if (before.containsKey(key))
                    a.put(key, before.get(key));
                if (after.containsKey(key))
                    b.put(key, after.get(key));
            }
        jdbc.update(
                "insert into audit_event(actor_id,target_type,target_id,action,before_data,after_data,aggregate_version,created_at) values (?,?,?,?,cast(? as jsonb),cast(? as jsonb),?,?)",
                actor.getId(), targetType, targetId, action, mapper.writeValueAsString(a), mapper.writeValueAsString(b),
                version, java.sql.Timestamp.from(clock.instant()));
        publicCache.changed();
    }
    /** Lots are internal: their history never touches the public cache. */
    public void recordLot(AdminUser actor, long lotId, String action, Map<String, Object> before, Map<String, Object> after) {
        jdbc.update(
                "insert into audit_event(actor_id,target_type,target_id,action,before_data,after_data,aggregate_version,created_at) values (?,'ORDER_LOT',?,?,cast(? as jsonb),cast(? as jsonb),0,?)",
                actor.getId(), lotId, action, mapper.writeValueAsString(before), mapper.writeValueAsString(after),
                java.sql.Timestamp.from(clock.instant()));
    }
    public void recordOrder(AdminUser actor,long targetId,String action,Map<String,Object> before,Map<String,Object> after,long version) {
        var fields=Set.of("status","fulfillmentType","customerId","keepUntil","shippingFee","parcelWeightGrams","codAmount","declaredValue","customerPaymentMode","shippingPaymentType","orderItems","orderPayments","orderShipments","orderNotes","orderReturns","recipientNameChanged","recipientPhoneChanged","shippingAddressChanged");
        var a=new LinkedHashMap<String,Object>();var b=new LinkedHashMap<String,Object>();
        for(String key:fields)if(!Objects.equals(before.get(key),after.get(key))){if(before.containsKey(key))a.put(key,before.get(key));if(after.containsKey(key))b.put(key,after.get(key));}
        jdbc.update("insert into audit_event(actor_id,target_type,target_id,action,before_data,after_data,aggregate_version,created_at) values (?,'ORDER',?,?,cast(? as jsonb),cast(? as jsonb),?,?)",actor.getId(),targetId,action,mapper.writeValueAsString(a),mapper.writeValueAsString(b),version,java.sql.Timestamp.from(clock.instant()));
    }

}
