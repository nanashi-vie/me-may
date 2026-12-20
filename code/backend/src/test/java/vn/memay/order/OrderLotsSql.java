package vn.memay.order;
/** Lets test support outside this package build the key OrderLots uses. */
public final class OrderLotsSql {
 private OrderLotsSql(){}
 public static String key(String expr){return OrderLots.sql(expr);}
}
