package utility

import "testing"

func TestAgentErrors(t *testing.T) {
	for slug, code := range map[string]string{"roman-numerals": "INVALID_INPUT", "unknown": "UNKNOWN_TOOL", "merge-pdf": "UNSUPPORTED_TOOL"} {
		result, err := Run(slug, Object{})
		if err != nil || result.OK || result.Code != code {
			t.Fatalf("%s: %+v %v", slug, result, err)
		}
	}
}
func TestCatalog(t *testing.T) {
	rows, err := Catalog()
	if err != nil || len(rows) != 1037 {
		t.Fatalf("catalog: %d %v", len(rows), err)
	}
}
func TestConvert(t *testing.T) {
	if _, err := Convert([]byte("not an image"), Object{"format": "png"}); err == nil {
		t.Fatal("expected error")
	}
}
