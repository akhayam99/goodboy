#[cfg(target_os = "macos")]
mod stand_in {
    use goodboy_mail::apples_mail::Running;
    use goodboy_mail::serve::{serve, Mail};

    struct StandIn;

    impl Mail for StandIn {
        fn running(&self) -> Running {
            Running::ApplesMail
        }

        fn status(&self) -> i32 {
            0
        }

        fn run(&self, _script: &str, args: &[String]) -> Result<String, i32> {
            if args[1..].iter().any(|arg| arg == "slow") {
                std::thread::sleep(std::time::Duration::from_secs(30));
            }
            Ok(format!("ran with {}", args.len()))
        }
    }

    pub fn start() {
        goodboy_mail::present::tell_macos_we_started();
        let program = std::env::current_exe().unwrap();
        let resources = program
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join("Resources");
        let rule = std::fs::read_to_string(resources.join("rule")).unwrap();
        let name = std::env::args().nth(1).unwrap();
        let _ = serve(&name, &rule, &StandIn);
    }
}

fn main() {
    #[cfg(target_os = "macos")]
    stand_in::start();
}
