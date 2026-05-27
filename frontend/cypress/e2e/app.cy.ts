describe("Pose Tracker smoke test", () => {
  it("loads the application and shows the main interface", () => {
    cy.visit("/");

    cy.contains("Pose Tracker").should("be.visible");
  });
});