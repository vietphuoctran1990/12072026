declare global {
  interface Window {
    desktopAPI?: {
      printReceipt: () => Promise<void>;
    };
  }
}

/**
 * In trang hiện tại (chỉ phần hóa đơn hiển thị nhờ CSS @media print).
 * Trên desktop app (Electron) sẽ in im lặng ra máy in đã cấu hình;
 * trên trình duyệt sẽ mở hộp thoại in.
 */
export async function printReceipt() {
  if (window.desktopAPI?.printReceipt) {
    await window.desktopAPI.printReceipt();
  } else {
    window.print();
  }
}
