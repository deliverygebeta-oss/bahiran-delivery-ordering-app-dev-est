package com.bahirandelivery.app.telebirr;

import static org.junit.Assert.assertEquals;
import com.huawei.ethiopia.pay.sdk.api.core.data.PayInfo;
import org.junit.Test;

public class TelebirrSdkContractTest {
    @Test
    public void vendorPayInfoPreservesOpaqueServerValues() {
        String receiveCode = "TELEBIRR$BUYGOODS$123$150.00$opaque+/%=$5m";
        PayInfo info = new PayInfo.Builder()
            .setAppId("server-app-id")
            .setShortCode("00123")
            .setReceiveCode(receiveCode)
            .build();
        assertEquals("server-app-id", info.getAppId());
        assertEquals("00123", info.getShortCode());
        assertEquals(receiveCode, info.getReceiveCode());
    }
}
