package vn.memay.common;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.HexFormat;

/**
 * Who is calling, for counting only: never logged, never stored.
 * The header is believed as it is, so it must be one that the proxy in front always sets itself.
 */
@Component
public class ClientAddress {
    private static final int LONGEST_ADDRESS = 45;
    private final String header;

    public ClientAddress(@Value("${memay.limits.client-ip-header:}") String header) {
        this.header = header.trim();
    }

    public String of(HttpServletRequest request) {
        String value = header.isEmpty() ? null : request.getHeader(header);
        if (value != null) {
            // In a list such as X-Forwarded-For only the last entry was written by our own proxy.
            value = value.substring(value.lastIndexOf(',') + 1).trim();
            if (!value.isEmpty() && value.length() <= LONGEST_ADDRESS) return network(value);
        }
        return network(request.getRemoteAddr());
    }

    /** The address, or for IPv6 its /64: one home owns all of it and could use a new address for every call. */
    static String network(String ip) {
        if (!ip.contains(":")) return ip;
        try {
            byte[] address = InetAddress.getByName(ip).getAddress();
            return address.length == 16 ? HexFormat.of().formatHex(address, 0, 8) : ip;
        } catch (UnknownHostException notAnAddress) {
            return ip;
        }
    }
}
