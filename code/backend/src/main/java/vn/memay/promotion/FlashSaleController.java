package vn.memay.promotion;

import org.springframework.web.bind.annotation.*;

@RestController
public class FlashSaleController {
    private final FlashSaleService sales;

    public FlashSaleController(FlashSaleService sales) {
        this.sales = sales;
    }

    @GetMapping("/api/v1/flash-sale")
    public FlashSaleService.PublicSale active() {
        return sales.active();
    }
}
