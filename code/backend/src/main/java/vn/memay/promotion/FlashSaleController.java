package vn.memay.promotion;

import org.springframework.web.bind.annotation.*;
import vn.memay.common.AdminActorResolver;

@RestController
public class FlashSaleController {
    private final FlashSaleService sales;
    private final AdminActorResolver actors;

    public FlashSaleController(FlashSaleService sales, AdminActorResolver actors) {
        this.sales = sales;
        this.actors = actors;
    }

    @GetMapping("/api/v1/flash-sale")
    public FlashSaleService.PublicSale active() {
        return sales.active();
    }
}
