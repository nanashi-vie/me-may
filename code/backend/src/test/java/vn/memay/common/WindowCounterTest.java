package vn.memay.common;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class WindowCounterTest {
    private long now = 1_000_000;
    private final Clock clock = new Clock() {
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return Instant.ofEpochMilli(now); }
    };

    @Test void opensAgainWhenTheWindowOfThatKeyEnds() {
        var counter = new WindowCounter(clock, 2, Duration.ofMinutes(1));
        assertThat(counter.take("a")).isZero();
        now += 30_000;
        assertThat(counter.take("a")).isZero();
        assertThat(counter.take("a")).isEqualTo(30);
        assertThat(counter.take("b")).isZero();
        now += 29_999;
        assertThat(counter.take("a")).isEqualTo(1);
        now += 1;
        assertThat(counter.take("a")).isZero();
    }

    @Test void zeroTurnsItOff() {
        var counter = new WindowCounter(clock, 0, Duration.ofMinutes(1));
        for (int i = 0; i < 50; i++) assertThat(counter.take("a")).isZero();
    }

    @Test void aFlowOfNewKeysNeitherClosesTheShopNorFreesACaughtOne() {
        var counter = new WindowCounter(clock, 1, Duration.ofMinutes(1));
        for (int i = 0; i < WindowCounter.MAX_KEYS; i++) counter.add("key" + i);
        assertThat(counter.take("visitor")).isZero();
        assertThat(counter.take("visitor")).isZero();
        assertThat(counter.take("key0")).isEqualTo(60);
        now += 60_000;
        assertThat(counter.take("visitor")).isZero();
        assertThat(counter.take("visitor")).isEqualTo(60);
    }
}
