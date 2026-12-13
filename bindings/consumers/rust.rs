use open_utility_tools::*;
fn main() -> Result<()> {
    let data = std::fs::read("sample.png")?;
    assert!(to_roman(4000).is_err());
    let tools = discover("")?;
    let mut out = vec![tools.clone(), describe("polynomial-evaluator")?];
    for item in tools.as_array().unwrap() {
        out.push(run(
            item["slug"].as_str().unwrap(),
            item["example"]["input"].clone(),
        )?);
    }
    out.extend([
        run("roman-numerals", json!({"value":0}))?,
        run("unknown", json!({}))?,
        run("age-calculator", json!({}))?,
        json!(to_roman(42)?),
        add_business_days("2026-06-05", 1, json!({"holidays":["2026-06-08"]}))?,
        call("text/cases", "kebab", &[json!("Main List")])?,
        developer("asyncapi-validator-preview", json!({}))?,
        probe(&convert(&data, json!({"format":"png","maxWidth":40}))?)?,
        json!(catalog()?.as_array().unwrap().len()),
        exports()?,
    ]);
    println!("{}", json!(out));
    Ok(())
}
