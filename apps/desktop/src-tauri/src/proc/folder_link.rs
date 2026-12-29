use std::fs::OpenOptions;
use std::io;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::fs::OpenOptionsExt;
use std::os::windows::io::AsRawHandle;
use std::path::Path;

use windows_sys::Win32::Storage::FileSystem::{
    FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OPEN_REPARSE_POINT,
};
use windows_sys::Win32::System::Ioctl::FSCTL_SET_REPARSE_POINT;
use windows_sys::Win32::System::SystemServices::IO_REPARSE_TAG_MOUNT_POINT;
use windows_sys::Win32::System::IO::DeviceIoControl;

const DEVICE_ROAD: &str = r"\??\";
const AS_WRITTEN: &str = r"\\?\";
const NOT_ON_A_DISK: &str = "a folder link leads only to a folder on a disk of this computer";
const OFFSETS_AND_LENGTHS: usize = 8;

fn size_of_text(text: &[u16]) -> usize {
    size_of_val(text)
}

fn told(size: usize) -> io::Result<[u8; 2]> {
    u16::try_from(size)
        .map(u16::to_le_bytes)
        .map_err(|_| io::Error::new(io::ErrorKind::InvalidInput, "the folder name is too long"))
}

fn on_a_disk(target: &Path) -> io::Result<Vec<u16>> {
    let written: Vec<u16> = target.as_os_str().encode_wide().collect();
    let as_written: Vec<u16> = AS_WRITTEN.encode_utf16().collect();
    let name = written
        .strip_prefix(as_written.as_slice())
        .unwrap_or(&written);
    let start: Vec<char> = name
        .iter()
        .take(3)
        .filter_map(|unit| char::from_u32(u32::from(*unit)))
        .collect();
    if !matches!(start[..], [letter, ':', '\\'] if letter.is_ascii_alphabetic()) {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, NOT_ON_A_DISK));
    }
    Ok(name.to_vec())
}

fn record_of(target: &Path) -> io::Result<Vec<u8>> {
    let shown = on_a_disk(target)?;
    let followed: Vec<u16> = DEVICE_ROAD.encode_utf16().chain(shown.clone()).collect();
    let names: Vec<u16> = followed
        .iter()
        .copied()
        .chain([0])
        .chain(shown.iter().copied())
        .chain([0])
        .collect();
    let mut record = IO_REPARSE_TAG_MOUNT_POINT.to_le_bytes().to_vec();
    record.extend(told(OFFSETS_AND_LENGTHS + size_of_text(&names))?);
    record.extend([0, 0]);
    record.extend(told(0)?);
    record.extend(told(size_of_text(&followed))?);
    record.extend(told(size_of_text(&followed) + size_of::<u16>())?);
    record.extend(told(size_of_text(&shown))?);
    record.extend(names.iter().flat_map(|unit| unit.to_le_bytes()));
    Ok(record)
}

pub(crate) fn turn_into_link(empty_folder: &Path, target: &Path) -> io::Result<()> {
    let record = record_of(target)?;
    let folder = OpenOptions::new()
        .write(true)
        .custom_flags(FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OPEN_REPARSE_POINT)
        .open(empty_folder)?;
    let mut answered = 0;
    let is_set = unsafe {
        DeviceIoControl(
            folder.as_raw_handle(),
            FSCTL_SET_REPARSE_POINT,
            record.as_ptr().cast(),
            record.len() as u32,
            std::ptr::null_mut(),
            0,
            &mut answered,
            std::ptr::null_mut(),
        )
    } != 0;
    if !is_set {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}
