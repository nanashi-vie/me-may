package vn.memay.order;

import java.math.BigInteger;
import java.util.OptionalLong;
import java.util.regex.Pattern;

/** The amount as a bank prints it. */
final class BillText {
    /**
     * Exactly one number: plain or grouped by threes with one kind of separator. Signs and currency are ignored. ".00" may follow only
     * a thousand or more, and not with the separator of the groups: "250.00" and "1.250.00" are more likely cut off before the last digit.
     */
    private static final Pattern AMOUNT = Pattern.compile(
            "\\D*?(?:(\\d{1,3}([.,\\s\\u00A0\\u202F])\\d{3}(?:\\2\\d{3})*|\\d{4,})(?:(?!\\2)[.,]00)?|(\\d{1,3}))\\D*");
    private static final BigInteger MAX = BigInteger.valueOf(OrderValidation.MAX);

    private BillText() {}

    static OptionalLong amount(String text) {
        if (text == null) return OptionalLong.empty();
        var match = AMOUNT.matcher(text);
        if (!match.matches()) return OptionalLong.empty();
        var number = match.group(1) != null ? match.group(1) : match.group(3);
        var amount = new BigInteger(number.replaceAll("\\D", ""));
        return amount.signum() == 0 || amount.compareTo(MAX) > 0 ? OptionalLong.empty() : OptionalLong.of(amount.longValue());
    }
}
