use windows_sys::Wdk::System::SystemServices::RtlGetVersion;
use windows_sys::Win32::System::SystemInformation::OSVERSIONINFOW;

pub(crate) fn numbers() -> Option<[u32; 3]> {
    let mut told = OSVERSIONINFOW {
        dwOSVersionInfoSize: u32::try_from(size_of::<OSVERSIONINFOW>()).ok()?,
        ..Default::default()
    };
    let is_known = unsafe { RtlGetVersion(&mut told) } == 0;
    is_known.then_some([told.dwMajorVersion, told.dwMinorVersion, told.dwBuildNumber])
}
