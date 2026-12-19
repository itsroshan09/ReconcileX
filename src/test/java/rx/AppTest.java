package rx;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import java.net.*;
import java.net.http.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties={"spring.datasource.url=jdbc:h2:mem:test"})
class AppTest {
    @LocalServerPort int port;
    @Test void race() throws Exception {
        var client=HttpClient.newHttpClient();
        var url=URI.create("http://127.0.0.1:"+port+"/api");
        var id=UUID.randomUUID();
        var format="""
            {"id":"%s","rev":%d,"body":{"E":[],"T":[],"events":[]}}
            """;
        for(int rev=0;rev<=1;rev++){
            var request=HttpRequest.newBuilder(url).header("Content-Type","application/json")
                .POST(HttpRequest.BodyPublishers.ofString(format.formatted(id,rev))).build();
            var a=client.sendAsync(request,HttpResponse.BodyHandlers.ofString());
            var b=client.sendAsync(request,HttpResponse.BodyHandlers.ofString());
            assertEquals(Set.of(200,409),Set.of(a.get().statusCode(),b.get().statusCode()));
        }
        assertTrue(client.send(HttpRequest.newBuilder(url).build(),HttpResponse.BodyHandlers.ofString())
            .body().contains("\"rev\":2"));
    }
}