#[cfg(target_os = "macos")]
fn main() {
    use goodboy_mail_wire::port::Outbox;
    use std::os::unix::process::CommandExt;
    use std::time::Duration;

    let args: Vec<String> = std::env::args().collect();
    let mut out = Outbox::find(&args[1]).expect("find the name");
    out.send(b"hello", None, Duration::from_secs(5))
        .expect("send");
    if let Some(next) = args.get(2) {
        let error = std::process::Command::new(next).arg("--stay").exec();
        panic!("the change of program failed: {error}");
    }
    std::thread::sleep(Duration::from_secs(20));
}

#[cfg(not(target_os = "macos"))]
fn main() {}
