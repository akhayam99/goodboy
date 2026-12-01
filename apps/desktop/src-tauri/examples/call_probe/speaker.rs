use std::process::{Child, Command, Stdio};

#[derive(Default)]
pub struct Speaker {
    child: Option<Child>,
}

impl Speaker {
    pub fn say(&mut self, text: &str) {
        self.stop();
        self.child = Command::new("say")
            .arg(text)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .ok();
    }

    pub fn stop(&mut self) {
        if let Some(mut child) = self.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

impl Drop for Speaker {
    fn drop(&mut self) {
        self.stop();
    }
}
