use std::ffi::c_void;

use windows_sys::Win32::Foundation::LocalFree;

pub(crate) struct SystemMemory(*mut c_void);

unsafe impl Send for SystemMemory {}
unsafe impl Sync for SystemMemory {}

impl SystemMemory {
    pub(crate) unsafe fn owned(address: *mut c_void) -> Option<Self> {
        (!address.is_null()).then_some(Self(address))
    }

    pub(crate) fn address(&self) -> *mut c_void {
        self.0
    }
}

impl Drop for SystemMemory {
    fn drop(&mut self) {
        unsafe { LocalFree(self.0) };
    }
}
