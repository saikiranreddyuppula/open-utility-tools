import com.google.gson.JsonArray;
import io.github.saikiranreddyuppula.utility.Utility;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

class Consumer {
    public static void main(String[] args) throws Exception {
        var data = Files.readAllBytes(Path.of("sample.png"));
        try {
            Utility.toRoman(4000);
            throw new AssertionError("Accepted invalid input");
        } catch (IllegalArgumentException expected) {}
        var tools = Utility.discover("").getAsJsonArray();
        var out = new JsonArray();
        out.add(tools);
        out.add(Utility.describe("polynomial-evaluator"));
        for (var item : tools) {
            var tool = item.getAsJsonObject();
            out.add(Utility.run(tool.get("slug").getAsString(), tool.getAsJsonObject("example").get("input")));
        }
        out.add(Utility.run("roman-numerals", Map.of("value", 0)));
        out.add(Utility.run("unknown", Map.of()));
        out.add(Utility.run("age-calculator", Map.of()));
        out.add(Utility.toRoman(42));
        out.add(Utility.addBusinessDays("2026-06-05", 1, Map.of("holidays", List.of("2026-06-08"))));
        out.add(Utility.call("text/cases", "kebab", "Main List"));
        out.add(Utility.developer("asyncapi-validator-preview", Map.of()));
        out.add(Utility.probe(Utility.convert(data, Map.of("format", "png", "maxWidth", 40))));
        out.add(Utility.catalog().getAsJsonArray().size());
        out.add(Utility.exports());
        System.out.println(out);
    }
}
