import { render, screen } from "@testing-library/react";
import CreatorLogin from "@/app/login/creator/page";
import ViewerLogin from "@/app/login/viewer/page";

describe("Creator Login page", () => {
  test("renders login form", () => {
    render(<CreatorLogin />);

    expect(
      screen.getByRole("heading", { name: /login/i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /login/i })
    ).toBeInTheDocument();
  });
});

describe("Viewer Login page", () => {
  test("renders login form", () => {
    render(<ViewerLogin />);

    expect(
      screen.getByRole("heading", { name: /login/i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /login/i })
    ).toBeInTheDocument();
  });
});