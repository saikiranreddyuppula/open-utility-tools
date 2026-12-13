// Package utility runs the bundled Open Utility Tools core locally with Node.js 20+.
package utility

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os/exec"
	"time"
)

//go:embed core.mjs.gz
var runtime []byte

const bootstrap = `const b=require('fs').readFileSync(0),i=b.indexOf(10),js=require('zlib').gunzipSync(b.subarray(i+1));import('data:text/javascript;base64,'+js.toString('base64')).then(m=>m.execute(b.subarray(0,i).toString('utf8'))).then(s=>process.stdout.write(s)).catch(()=>process.exit(1))`

type Object = map[string]any

// Result preserves the agent contract; a rejected input is not a transport error.
type Result struct {
	OK      bool   `json:"ok"`
	Value   any    `json:"value,omitempty"`
	Code    string `json:"code,omitempty"`
	Message string `json:"message,omitempty"`
}

func invoke[T any](op string, args ...any) (T, error) {
	var zero T
	data, err := json.Marshal(Object{"op": op, "args": args})
	if err != nil {
		return zero, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "node", "-e", bootstrap)
	cmd.Stdin = bytes.NewReader(append(append(data, '\n'), runtime...))
	out, err := cmd.Output()
	if ctx.Err() != nil {
		return zero, ctx.Err()
	}
	if err != nil {
		return zero, fmt.Errorf("local core requires Node.js 20+: %w", err)
	}
	var response struct {
		Value T                               `json:"value"`
		Error *struct{ Name, Message string } `json:"error"`
	}
	if err = json.Unmarshal(out, &response); err != nil {
		return zero, err
	}
	if response.Error != nil {
		return zero, fmt.Errorf("%s: %s", response.Error.Name, response.Error.Message)
	}
	return response.Value, nil
}

func Discover(query string) ([]Object, error)    { return invoke[[]Object]("discover", query) }
func Describe(slug string) (Object, error)       { return invoke[Object]("describe", slug) }
func Run(slug string, input any) (Result, error) { return invoke[Result]("run", slug, input) }
func Catalog() ([]Object, error)                 { return invoke[[]Object]("catalog") }
func Exports() (map[string][]string, error)      { return invoke[map[string][]string]("exports") }
func Definition(slug string) (Object, error)     { return invoke[Object]("definition", slug) }
func Developer(slug string, fields map[string]string) (Object, error) {
	return invoke[Object]("developer", slug, fields)
}

// Call decodes a direct export's return value into T.
func Call[T any](module, name string, args ...any) (T, error) {
	return invoke[T]("call", append([]any{module, name}, args...)...)
}

func ToRoman(number int) (string, error) { return Call[string]("math", "toRoman", number) }
func AddBusinessDays(start string, count int, options Object) (Object, error) {
	if options == nil {
		options = Object{}
	}
	return Call[Object]("time/add-business-days", "addBusinessDays", start, count, options)
}
func Probe(data []byte) (Object, error) {
	return Call[Object]("image", "probe", Object{"$bytes": data})
}
func Convert(data []byte, options Object) ([]byte, error) {
	result, err := Call[map[string]string]("image", "convert", Object{"$bytes": data}, options)
	if err != nil {
		return nil, err
	}
	return base64.StdEncoding.DecodeString(result["$bytes"])
}
