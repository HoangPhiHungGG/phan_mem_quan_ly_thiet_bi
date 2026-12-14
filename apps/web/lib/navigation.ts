export type RouteMeta = {
  title: string;
  breadcrumb: Array<{ label: string; href?: string }>;
};

export function getRouteMeta(pathname: string, search?: string): RouteMeta {
  if (pathname === "/") {
    return {
      title: "Tổng quan hệ thống",
      breadcrumb: [{ label: "Trang chủ" }, { label: "Tổng quan" }],
    };
  }
  if (pathname === "/thiet-bi") {
    return {
      title: "Quản lý thiết bị",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Quản lý thiết bị" },
      ],
    };
  }
  if (pathname.startsWith("/thiet-bi/")) {
    return {
      title: "Chi tiết hồ sơ thiết bị",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Quản lý thiết bị", href: "/thiet-bi" },
        { label: "Chi tiết" },
      ],
    };
  }
  if (pathname.startsWith("/cap-phat")) {
    return {
      title: "Cấp phát thiết bị",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Cấp phát / Thu hồi" },
        { label: "Cấp phát" },
      ],
    };
  }
  if (pathname.startsWith("/thu-hoi")) {
    return {
      title: "Thu hồi thiết bị",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Cấp phát / Thu hồi" },
        { label: "Thu hồi" },
      ],
    };
  }
  if (pathname.startsWith("/muon-tra")) {
    return {
      title: "Mượn / trả thiết bị",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Nghiệp vụ" },
        { label: "Mượn / trả" },
      ],
    };
  }
  if (pathname.startsWith("/dieu-chuyen")) {
    return {
      title: "Điều chuyển thiết bị",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Nghiệp vụ" },
        { label: "Điều chuyển" },
      ],
    };
  }
  if (pathname.startsWith("/nhan-su")) {
    const tab = new URLSearchParams(search ?? "").get("tab") ?? "departments";
    const section =
      tab === "employees"
        ? "Nhân viên"
        : tab === "positions"
          ? "Chức vụ"
          : "Phòng ban";
    return {
      title: `Quản lý ${section.toLocaleLowerCase("vi-VN")}`,
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Tổ chức nhân sự", href: "/nhan-su?tab=departments" },
        { label: section },
      ],
    };
  }
  if (pathname.startsWith("/sua-chua")) {
    return {
      title: "Sửa chữa & Bảo trì",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Sửa chữa / Bảo trì" },
      ],
    };
  }
  if (pathname.startsWith("/kho")) {
    return {
      title: "Quản lý kho",
      breadcrumb: [{ label: "Trang chủ", href: "/" }, { label: "Kho" }],
    };
  }
  if (pathname.startsWith("/kiem-ke")) {
    return {
      title: "Kiểm kê thiết bị",
      breadcrumb: [{ label: "Trang chủ", href: "/" }, { label: "Kiểm kê" }],
    };
  }
  if (pathname.startsWith("/thanh-ly")) {
    return {
      title: "Thanh lý tài sản",
      breadcrumb: [{ label: "Trang chủ", href: "/" }, { label: "Thanh lý" }],
    };
  }
  if (pathname.startsWith("/bao-cao")) {
    return {
      title: "Báo cáo & Thống kê",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Báo cáo / Thống kê" },
      ],
    };
  }
  if (pathname.startsWith("/quan-tri/tai-khoan")) {
    return {
      title: "Quản lý tài khoản & Phân quyền",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Quản lý tài khoản" },
      ],
    };
  }
  if (pathname.startsWith("/danh-muc")) {
    return {
      title: "Cài đặt danh mục",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Cài đặt danh mục" },
      ],
    };
  }
  if (pathname.startsWith("/tai-khoan")) {
    return {
      title: "Thông tin tài khoản",
      breadcrumb: [
        { label: "Trang chủ", href: "/" },
        { label: "Cài đặt tài khoản" },
      ],
    };
  }
  if (pathname.startsWith("/thong-bao")) {
    return {
      title: "Thông báo hệ thống",
      breadcrumb: [{ label: "Trang chủ", href: "/" }, { label: "Thông báo" }],
    };
  }
  return {
    title: "Quản lý thiết bị IT",
    breadcrumb: [{ label: "Trang chủ", href: "/" }],
  };
}
