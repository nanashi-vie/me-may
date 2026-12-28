package vn.memay.order;

import java.io.IOException;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import vn.memay.common.AdminActorResolver;
import vn.memay.media.ImageValidator;
import vn.memay.media.UploadLimiter;

/** Reads the amount on a transfer receipt for the payment form. Stores nothing: the owner checks the number and saves the payment. */
@RestController
class BillAmountController {
    private final AdminActorResolver actors;
    private final OrderMutations mutations;
    private final UploadLimiter uploads;
    private final ImageValidator images;
    private final BillAmountReader reader;

    BillAmountController(AdminActorResolver actors, OrderMutations mutations, UploadLimiter uploads, ImageValidator images,
            BillAmountReader reader) {
        this.actors = actors;
        this.mutations = mutations;
        this.uploads = uploads;
        this.images = images;
        this.reader = reader;
    }

    /** No transaction here: a model may take ten seconds, and the pool has five connections. */
    @PostMapping(value = "/api/v1/admin/orders/payment-proofs/amount", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    BillAmountReader.Result amount(Authentication authentication, @RequestParam("proof") MultipartFile proof) throws IOException {
        var actor = actors.current(authentication);
        mutations.requireOwner(actor, false);
        try (var slot = uploads.acquire(actor.getId())) {
            byte[] image = proof.getBytes();
            boolean png = images.validate(image).format().equals("png");
            return reader.read(image, png ? MediaType.IMAGE_PNG_VALUE : MediaType.IMAGE_JPEG_VALUE);
        }
    }
}
