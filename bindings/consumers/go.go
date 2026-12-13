package main

import (
	"encoding/json"
	u "github.com/saikiranreddyuppula/open-utility-tools/packages/go"
	"os"
)

func must[T any](value T, err error) T {
	if err != nil {
		panic(err)
	}
	return value
}
func main() {
	data := must(os.ReadFile("sample.png"))
	if _, err := u.ToRoman(4000); err == nil {
		panic("accepted invalid input")
	}
	tools := must(u.Discover(""))
	out := []any{tools, must(u.Describe("polynomial-evaluator"))}
	for _, spec := range tools {
		out = append(out, must(u.Run(spec["slug"].(string), spec["example"].(u.Object)["input"])))
	}
	out = append(out,
		must(u.Run("roman-numerals", u.Object{"value": 0})), must(u.Run("unknown", u.Object{})),
		must(u.Run("age-calculator", u.Object{})), must(u.ToRoman(42)),
		must(u.AddBusinessDays("2026-06-05", 1, u.Object{"holidays": []string{"2026-06-08"}})),
		must(u.Call[string]("text/cases", "kebab", "Main List")),
		must(u.Developer("asyncapi-validator-preview", map[string]string{})),
		must(u.Probe(must(u.Convert(data, u.Object{"format": "png", "maxWidth": 40})))),
		len(must(u.Catalog())), must(u.Exports()))
	if err := json.NewEncoder(os.Stdout).Encode(out); err != nil {
		panic(err)
	}
}
