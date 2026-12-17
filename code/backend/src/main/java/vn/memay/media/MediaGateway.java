package vn.memay.media;

import java.io.InputStream;

public interface MediaGateway {
    record UploadedMedia(String assetId, String publicId, String format, long bytes, int width, int height) {
    }

    enum DeleteResult {
        DELETED, NOT_FOUND
    }

    UploadedMedia upload(String publicId, byte[] bytes);

    InputStream openPreview(String publicId);

    default InputStream openAdminPreview(String publicId, int width) {
        if(width!=320 && width!=1280)throw new IllegalArgumentException("Invalid admin media size");
        return openPreview(publicId);
    }

    record AdminImage(InputStream stream, String mime) {}

    /** Smallest cover for admin lists: WebP when the provider has it, else JPEG. */
    default AdminImage openAdminThumbnail(String publicId) {
        return new AdminImage(openAdminPreview(publicId, 320), "image/jpeg");
    }

    default InputStream openPublicPreview(String publicId) {
        return openPreview(publicId);
    }

    default InputStream openPublicPreview(String publicId, int width, String format) {
        return openPublicPreview(publicId);
    }

    DeleteResult delete(String publicId);
}
