use std::sync::mpsc::{channel, Sender};

type Job = Box<dyn FnOnce() + Send>;

pub(crate) struct Queue {
    sender: Sender<Job>,
}

impl Queue {
    pub(crate) fn start() -> Self {
        let (sender, receiver) = channel::<Job>();
        std::thread::spawn(move || {
            for job in receiver {
                job();
            }
        });
        Self { sender }
    }

    pub(crate) fn push(&self, job: Job) {
        let _ = self.sender.send(job);
    }
}

#[cfg(test)]
mod tests {
    use std::sync::{Arc, Mutex};

    use super::*;

    #[test]
    fn runs_jobs_one_at_a_time_in_the_order_they_were_pushed() {
        let queue = Queue::start();
        let seen = Arc::new(Mutex::new(Vec::new()));
        for n in 0..20 {
            let seen = seen.clone();
            queue.push(Box::new(move || {
                if n == 0 {
                    std::thread::sleep(std::time::Duration::from_millis(30));
                }
                seen.lock().expect("lock").push(n);
            }));
        }
        let (done, wait) = std::sync::mpsc::channel();
        queue.push(Box::new(move || {
            let _ = done.send(());
        }));
        wait.recv().expect("done");
        assert_eq!(*seen.lock().expect("lock"), (0..20).collect::<Vec<_>>());
    }
}
