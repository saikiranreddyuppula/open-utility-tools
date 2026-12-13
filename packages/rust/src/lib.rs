//! Local bindings to Open Utility Tools 0.3.0. Requires Node.js 20+ on PATH.
//! ```
//! assert_eq!(open_utility_tools::to_roman(42).unwrap(), "XLII");
//! ```
use base64::{engine::general_purpose::STANDARD, Engine};
pub use serde_json::{json, Value};
use std::{
    io::{self, Read, Write},
    process::{Command, Stdio},
    time::Duration,
};
use wait_timeout::ChildExt;

const RUNTIME: &[u8] = include_bytes!("../core.mjs.gz");
const BOOT: &str = r#"const b=require('fs').readFileSync(0),i=b.indexOf(10),js=require('zlib').gunzipSync(b.subarray(i+1));import('data:text/javascript;base64,'+js.toString('base64')).then(m=>m.execute(b.subarray(0,i).toString('utf8'))).then(s=>process.stdout.write(s)).catch(()=>process.exit(1))"#;
pub type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;

fn invoke(op: &str, args: Value) -> Result<Value> {
    let mut child = Command::new("node")
        .args(["-e", BOOT])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()?;
    let mut stdin = child.stdin.take().unwrap();
    let mut stdout = child.stdout.take().unwrap();
    let reader = std::thread::spawn(move || {
        let mut data = Vec::new();
        stdout.read_to_end(&mut data)?;
        Ok::<_, io::Error>(data)
    });
    let written = (|| -> io::Result<()> {
        writeln!(stdin, "{}", json!({"op": op, "args": args}))?;
        stdin.write_all(RUNTIME)
    })();
    drop(stdin);
    let status = child.wait_timeout(Duration::from_secs(30))?;
    if status.is_none() {
        let _ = child.kill();
        child.wait()?;
    }
    let bytes = reader.join().map_err(|_| "Core output reader failed")??;
    written?;
    if !status.ok_or("Core timeout")?.success() {
        return Err("Core requires Node.js 20+".into());
    }
    let mut response: Value = serde_json::from_slice(&bytes)?;
    if let Some(err) = response.get("error") {
        return Err(err.to_string().into());
    }
    Ok(response["value"].take())
}

pub fn discover(query: &str) -> Result<Value> {
    invoke("discover", json!([query]))
}
pub fn describe(slug: &str) -> Result<Value> {
    invoke("describe", json!([slug]))
}
/// Returns the npm agent envelope. Inspect `ok` for operation-level errors.
pub fn run(slug: &str, input: Value) -> Result<Value> {
    invoke("run", json!([slug, input]))
}
pub fn catalog() -> Result<Value> {
    invoke("catalog", json!([]))
}
pub fn exports() -> Result<Value> {
    invoke("exports", json!([]))
}
pub fn definition(slug: &str) -> Result<Value> {
    invoke("definition", json!([slug]))
}
pub fn developer(slug: &str, fields: Value) -> Result<Value> {
    invoke("developer", json!([slug, fields]))
}
pub fn call(module: &str, name: &str, args: &[Value]) -> Result<Value> {
    let mut params = vec![json!(module), json!(name)];
    params.extend_from_slice(args);
    invoke("call", Value::Array(params))
}
pub fn to_roman(number: i32) -> Result<String> {
    Ok(serde_json::from_value(call(
        "math",
        "toRoman",
        &[json!(number)],
    )?)?)
}
pub fn add_business_days(start: &str, count: i32, options: Value) -> Result<Value> {
    call(
        "time/add-business-days",
        "addBusinessDays",
        &[json!(start), json!(count), options],
    )
}
pub fn probe(bytes: &[u8]) -> Result<Value> {
    call(
        "image",
        "probe",
        &[json!({"$bytes":STANDARD.encode(bytes)})],
    )
}
pub fn convert(bytes: &[u8], options: Value) -> Result<Vec<u8>> {
    let result = call(
        "image",
        "convert",
        &[json!({"$bytes":STANDARD.encode(bytes)}), options],
    )?;
    Ok(STANDARD.decode(result["$bytes"].as_str().ok_or("No image output")?)?)
}
