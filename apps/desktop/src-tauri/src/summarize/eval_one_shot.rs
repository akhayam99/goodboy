use std::{env, fs};

use super::{run_summarize, SummarizeArgs, SummarizeRegistry};

#[test]
#[ignore = "calls a real model, the voice eval runs it with VOICE_EVAL_ONE_SHOT_BIN"]
fn answers_one_eval_prompt() {
    let (Ok(input), Ok(output)) = (
        env::var("VOICE_EVAL_ONE_SHOT_IN"),
        env::var("VOICE_EVAL_ONE_SHOT_OUT"),
    ) else {
        println!("voice eval one-shot skipped, no input file");
        return;
    };
    let prompt = fs::read(input).expect("the eval wrote the prompt");
    let args: SummarizeArgs = serde_json::from_slice(&prompt).expect("the prompt is valid");
    let registry = SummarizeRegistry::new();
    let result = run_summarize(&registry.0, &args, &[]).expect("the one-shot starts");
    let answer = serde_json::to_vec(&result).expect("the answer is plain data");
    fs::write(output, answer).expect("the answer is saved for the eval");
}
