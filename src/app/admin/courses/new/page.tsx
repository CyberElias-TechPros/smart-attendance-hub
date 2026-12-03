import { redirect } from "next/navigation";

export default function AddCourseRedirectPage() {
  redirect("/admin/courses/manage?new=1");
}
