use std::io::{stdin, stdout, BufReader, BufWriter};
use std::process::ExitCode;

use goodboy_speak::model::{Voiced, TEMPERATURE};
use goodboy_speak::server::serve;
use goodboy_speak::threads::{limit_threads, THREADS};

fn main() -> ExitCode {
    limit_threads(THREADS);
    let served = serve(BufReader::new(stdin()), BufWriter::new(stdout()), |paths| {
        Voiced::load(paths, TEMPERATURE, None)
    });
    match served {
        Ok(()) => ExitCode::SUCCESS,
        Err(_) => ExitCode::FAILURE,
    }
}
