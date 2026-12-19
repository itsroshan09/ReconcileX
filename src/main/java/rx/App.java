package rx;

import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletRequest;

@SpringBootApplication
@RestController
public class App {
    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(App.class);
        app.setDefaultProperties(Map.of("server.address","127.0.0.1",
            "spring.datasource.url","jdbc:h2:file:./data/ledger",
            "spring.main.banner-mode","off"));
        var context = app.run(args);
        if (Arrays.asList(args).contains("--stop-on-input")) {
            try { System.in.read(); } catch (java.io.IOException ignored) {}
            context.close();
        }
    }

    private final JdbcTemplate db;
    public App(JdbcTemplate db) {
        this.db = db;
        db.execute("CREATE TABLE IF NOT EXISTS sessions(id UUID PRIMARY KEY, rev INT, body CLOB)");
    }

    record Snapshot(UUID id, int rev, String body) {}

    @GetMapping("/api")
    public List<Snapshot> list(HttpServletRequest req) {
        local(req);
        return db.query("SELECT * FROM sessions", (rs,i) ->
            new Snapshot(rs.getObject(1,UUID.class),rs.getInt(2),rs.getString(3)));
    }

    private void local(HttpServletRequest req) {
        String host = req.getHeader("Host");
        if (!("127.0.0.1:"+req.getLocalPort()).equals(host))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    @PostMapping(value="/api", consumes="application/json")
    public int save(HttpServletRequest req) throws Exception {
        local(req);
        byte[] bytes = req.getInputStream().readNBytes(16000001);
        if (bytes.length>16000000) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        var mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        JsonNode doc = mapper.readTree(bytes);
        UUID id = UUID.fromString(doc.path("id").asText());
        int rev = doc.path("rev").asInt(-1);
        JsonNode body = doc.path("body");
        if (!body.path("E").isArray() || !body.path("T").isArray() || !body.path("events").isArray())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        try {
            if (rev==0) return db.update("INSERT INTO sessions VALUES (?,1,?)",id,body.toString());
            if (db.update("UPDATE sessions SET body=?, rev=rev+1 WHERE id=? AND rev=?",
                    body.toString(),id,rev)==1) return rev+1;
        } catch (org.springframework.dao.DuplicateKeyException ignored) {
            // Same identifier inserted concurrently.
        }
        throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
}
