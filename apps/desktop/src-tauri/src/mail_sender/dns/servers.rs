use std::io::Read;
use std::net::{IpAddr, Ipv6Addr, SocketAddr, SocketAddrV6};

const RESOLV_CONF: &str = "/etc/resolv.conf";
const MAX_FILE_BYTES: u64 = 64 * 1024;
const MAX_SERVERS: usize = 3;
const DNS_PORT: u16 = 53;

pub(super) fn system_servers() -> Vec<SocketAddr> {
    let mut text = String::new();
    let read = std::fs::File::open(RESOLV_CONF)
        .and_then(|file| file.take(MAX_FILE_BYTES).read_to_string(&mut text));
    if read.is_err() {
        return Vec::new();
    }
    servers_of(&text)
}

fn servers_of(text: &str) -> Vec<SocketAddr> {
    text.lines()
        .filter_map(|line| {
            let mut words = line.split_whitespace();
            if words.next() != Some("nameserver") {
                return None;
            }
            server_of(words.next()?)
        })
        .take(MAX_SERVERS)
        .collect()
}

fn server_of(word: &str) -> Option<SocketAddr> {
    let Some((address, zone)) = word.split_once('%') else {
        let ip: IpAddr = word.parse().ok()?;
        return (!needs_zone(ip)).then(|| SocketAddr::new(ip, DNS_PORT));
    };
    let ip: Ipv6Addr = address.parse().ok()?;
    let scope = zone.parse::<u32>().ok()?;
    Some(SocketAddr::V6(SocketAddrV6::new(ip, DNS_PORT, 0, scope)))
}

fn needs_zone(ip: IpAddr) -> bool {
    matches!(ip, IpAddr::V6(v6) if v6.segments()[0] & 0xffc0 == 0xfe80)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shown(text: &str) -> Vec<String> {
        servers_of(text).iter().map(ToString::to_string).collect()
    }

    #[test]
    fn the_name_servers_are_read_and_capped_at_three() {
        let text = "# generated\nsearch acme.example\nnameserver 192.0.2.1\n nameserver\t2001:db8::1\nnameserver 192.0.2.2\nnameserver 192.0.2.3\n";
        assert_eq!(
            shown(text),
            ["192.0.2.1:53", "[2001:db8::1]:53", "192.0.2.2:53"]
        );
    }

    #[test]
    fn a_link_local_server_needs_a_numbered_zone() {
        assert_eq!(shown("nameserver fe80::1%4"), ["[fe80::1%4]:53"]);
        assert!(shown("nameserver fe80::1%en0\nnameserver fe80::1").is_empty());
        assert!(shown("nameserver\nnameserver nothing\n#nameserver 192.0.2.1").is_empty());
    }
}
