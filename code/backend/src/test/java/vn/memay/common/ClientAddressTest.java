package vn.memay.common;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class ClientAddressTest {
    private static String of(String header, String value) {
        var request = new MockHttpServletRequest();
        request.setRemoteAddr("10.0.0.9");
        if (value != null) request.addHeader("X-Forwarded-For", value);
        return new ClientAddress(header).of(request);
    }

    /** One home gets a whole /64, so its addresses share one limit. */
    @Test void addressesOfOneIpv6NetworkShareTheirLimit() {
        assertThat(ClientAddress.network("2001:db8:1:2:aaaa::1")).isEqualTo(ClientAddress.network("2001:db8:1:2:bbbb:0:0:9"));
        assertThat(ClientAddress.network("2001:db8:1:2::1")).isNotEqualTo(ClientAddress.network("2001:db8:1:3::1"));
        assertThat(ClientAddress.network("203.0.113.7")).isEqualTo("203.0.113.7");
        assertThat(ClientAddress.network("not:an address")).isEqualTo("not:an address");
    }

    @Test void aListCountsByTheEntryOfOurOwnProxy() {
        assertThat(of("X-Forwarded-For", "1.1.1.1, 203.0.113.7")).isEqualTo("203.0.113.7");
    }

    @Test void withoutAUsableHeaderTheConnectionCounts() {
        assertThat(of("X-Forwarded-For", null)).isEqualTo("10.0.0.9");
        assertThat(of("X-Forwarded-For", " ")).isEqualTo("10.0.0.9");
        assertThat(of("X-Forwarded-For", "9".repeat(46))).isEqualTo("10.0.0.9");
        assertThat(of("", "203.0.113.7")).isEqualTo("10.0.0.9");
    }
}
