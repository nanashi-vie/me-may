package vn.memay.order;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import static org.assertj.core.api.Assertions.*;

class BillTextTest {
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "250.000 VND|250000", "250,000đ|250000", "250 000 đ|250000", "250\u00A0000 đ|250000", "VND 250000|250000",
            "250,000.00|250000", "250.000,00|250000", "-1.000.000 ₫|1000000", "+1,000,000 VND|1000000",
            "9.007.199.254.740.991|9007199254740991", "250000,00|250000", "500 đ|500" })
    void readsOneAmount(String text, long amount) {
        assertThat(BillText.amount(text)).hasValue(amount);
    }

    /** Two separators, broken groups, two numbers, nothing, out of range, or a last group cut off ("250.00" of "250.000"): not a number to trust. */
    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = { "9.007.199.254.740.992", "99999999999999999999999", "0đ", "VND", "1.000,000", "25.00.000", "250.5", "250.00", "250,00 đ", "1.250.00",
            "250.000 phí 1.100" })
    void refusesTheRest(String text) {
        assertThat(BillText.amount(text)).isEmpty();
    }
}
