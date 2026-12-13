package io.github.saikiranreddyuppula.utility;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/** Open Utility Tools 0.3.0. Calls run locally with Node.js 20+ and a 30-second deadline. */
public final class Utility {
    private static final String BOOT = "const b=require('fs').readFileSync(0),i=b.indexOf(10),js=require('zlib').gunzipSync(b.subarray(i+1));import('data:text/javascript;base64,'+js.toString('base64')).then(m=>m.execute(b.subarray(0,i).toString('utf8'))).then(s=>process.stdout.write(s)).catch(()=>process.exit(1))";
    private static final Gson JSON = new GsonBuilder().serializeNulls().create();

    private Utility() {}

    private static JsonElement invoke(String op, Object... args) {
        Process process = null;
        try (InputStream resource = Utility.class.getResourceAsStream("/core.mjs.gz")) {
            if (resource == null) throw new IOException("Missing bundled core");
            byte[] request = JSON.toJson(Map.of("op", op, "args", args))
                .getBytes(java.nio.charset.StandardCharsets.UTF_8);
            process = new ProcessBuilder("node", "-e", BOOT)
                .redirectError(ProcessBuilder.Redirect.DISCARD).start();
            try (OutputStream input = process.getOutputStream()) {
                input.write(request);
                input.write('\n');
                resource.transferTo(input);
            }
            // Drain stdout concurrently: the catalog exceeds the OS pipe buffer.
            var child = process;
            var reader = new java.util.concurrent.FutureTask<>(() -> {
                try (InputStream output = child.getInputStream()) {
                    return new String(output.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
                }
            });
            new Thread(reader, "utility-output").start();
            if (!process.waitFor(30, TimeUnit.SECONDS)) throw new IOException("Core timed out");
            if (process.exitValue() != 0) throw new IOException("Node execution failed");
            JsonObject envelope = JsonParser.parseString(reader.get()).getAsJsonObject();
            if (envelope.has("error")) {
                throw new IllegalArgumentException(envelope.getAsJsonObject("error").get("message").getAsString());
            }
            return envelope.get("value");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Core interrupted", e);
        } catch (IOException | java.util.concurrent.ExecutionException e) {
            throw new IllegalStateException("Cannot run bundled core; check Node.js 20+", e);
        } finally {
            if (process != null && process.isAlive()) process.destroyForcibly();
        }
    }

    /** Search supported agent operations. An empty string lists all. */
    public static JsonElement discover(String query) { return invoke("discover", query); }
    /** Look up an npm capability. Unknown tools return JsonNull. */
    public static JsonElement describe(String slug) { return invoke("describe", slug); }
    /** Return the agent result envelope. Inspect ok before reading value. */
    public static JsonObject run(String slug, Object input) { return invoke("run", slug, input).getAsJsonObject(); }
    /** List all catalog entries with their binding capabilities. */
    public static JsonElement catalog() { return invoke("catalog"); }
    /** List callable paths, references and supported specialist slugs. */
    public static JsonObject exports() { return invoke("exports").getAsJsonObject(); }
    /** Describe a supported developer workflow's fields. */
    public static JsonObject definition(String slug) { return invoke("definition", slug).getAsJsonObject(); }
    /** Execute a supported developer workflow using string fields. */
    public static JsonObject developer(String slug, Map<String,String> fields) {
        return invoke("developer", slug, fields).getAsJsonObject();
    }
    /** Call an indexed export with positional arguments. Invalid calls throw IllegalArgumentException. */
    public static JsonElement call(String module, String name, Object... args) {
        List<Object> params = new ArrayList<>(List.of(module, name));
        params.addAll(Arrays.asList(args));
        return invoke("call", params.toArray());
    }
    /** Format an integer between 1 and 3999. */
    public static String toRoman(int value) { return call("math", "toRoman", value).getAsString(); }
    /** Shift an ISO calendar date with optional custom holidays and weekends. */
    public static JsonObject addBusinessDays(String start, int count, Map<String,?> options) {
        return call("time/add-business-days", "addBusinessDays", start, count, options).getAsJsonObject();
    }
    /** Read image dimensions and format. */
    public static JsonObject probe(byte[] input) {
        return call("image", "probe", Map.of("$bytes", Base64.getEncoder().encodeToString(input))).getAsJsonObject();
    }
    /** Convert an image with the npm raster options. */
    public static byte[] convert(byte[] input, Map<String,?> options) {
        var result = call("image", "convert", Map.of("$bytes", Base64.getEncoder().encodeToString(input)), options);
        return Base64.getDecoder().decode(result.getAsJsonObject().get("$bytes").getAsString());
    }
}
