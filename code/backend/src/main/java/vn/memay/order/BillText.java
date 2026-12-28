package vn.memay.order;

import java.math.BigInteger;
import java.util.OptionalLong;
import java.util.regex.Pattern;

/** The amount as a bank prints it. */
final class BillText {
    /** Exactly one number: plain or grouped by threes with one kind of separator, ".00" allowed. Signs and currency are ignored. */
    private static final Pattern AMOUNT = Pattern.compile(
            "\\D*?(\\d{1,3}(?:([.,\\s\\u00A0\\u202F])\\d{3}(?:\\2\\d{3})*)|\\d+)(?:[.,]00)?\\D*");
    private static final BigInteger MAX = BigInteger.valueOf(OrderValidation.MAX);

    private BillText() {}

    static OptionalLong amount(String text) {
        if (text == null) return OptionalLong.empty();
        var match = AMOUNT.matcher(text);
        if (!match.matches()) return OptionalLong.empty();
        var amount = new BigInteger(match.group(1).replaceAll("\\D", ""));
        return amount.signum() == 0 || amount.compareTo(MAX) > 0 ? OptionalLong.empty() : OptionalLong.of(amount.longValue());
    }
}
