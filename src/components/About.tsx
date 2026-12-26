import { TARGET_FIELD_INFO } from '../types/prediction'

export default function About() {
  return (
    <div className="page-stack">
      <div className="page-header">
        <div className="page-header-copy">
          <h1 className="page-title">About Superdb</h1>
          <p className="page-subtitle">
            Frontend interface for the externally hosted Student Grade Prediction System.
          </p>
        </div>
      </div>

      <section className="panel" aria-labelledby="about-overview-title">
        <div className="panel-header">
          <h2 id="about-overview-title" className="panel-title">
            Purpose and architecture
          </h2>
        </div>
        <div className="about-prose">
          <p>
            Superdb is a web-based interface for an ML-powered student grade
            prediction system. It enables users to submit relevant student
            academic, demographic, and learning-environment information to an
            externally hosted machine learning service and view the resulting
            examination score predictions.
          </p>
          <p>
            The application provides a user-friendly interface for interacting
            with the prediction service, managing user profiles, and reviewing
            prediction history. All user authentication, profile records,
            avatars, and saved prediction records are managed through Supabase
            with Row Level Security and local IndexedDB profile caching.
          </p>
          <div className="repository-callout">
            <div>
              <p className="repository-callout-title">
                Explore the machine learning project
              </p>
              <p className="repository-callout-copy">
                Review the model source, training pipeline, and implementation
                on GitHub.
              </p>
            </div>
            <a
              className="button button-secondary repository-link"
              href="https://github.com/adamu-joseph/student-performance-indicator"
              target="_blank"
              rel="noopener noreferrer"
            >
              View on GitHub
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </section>

      <section className="panel" aria-labelledby="about-features-title">
        <div className="panel-header">
          <div>
            <h2 id="about-features-title" className="panel-title">
              Input feature schema
            </h2>
            <p className="panel-subtitle">
              19 validated input features grouped across four sections.{' '}
              {TARGET_FIELD_INFO.field} ({TARGET_FIELD_INFO.min}–
              {TARGET_FIELD_INFO.max}) is excluded from inputs to prevent target
              leakage.
            </p>
          </div>
        </div>

        <div className="feature-group-grid">
          <div>
            <h3 className="panel-title">A. Student Background</h3>
            <ul className="feature-group-list">
              <li>Gender (Female, Male)</li>
              <li>Family_Income (Low, Medium, High)</li>
              <li>Parental_Education_Level (High School, College, Postgraduate)</li>
              <li>Parental_Involvement (Low, Medium, High)</li>
              <li>Learning_Disabilities (No, Yes)</li>
            </ul>
          </div>

          <div>
            <h3 className="panel-title">B. Learning Environment</h3>
            <ul className="feature-group-list">
              <li>Access_to_Resources (Low, Medium, High)</li>
              <li>Internet_Access (No, Yes)</li>
              <li>School_Type (Private, Public)</li>
              <li>Teacher_Quality (Low, Medium, High)</li>
              <li>Peer_Influence (Negative, Neutral, Positive)</li>
              <li>Distance_from_Home (Far, Moderate, Near)</li>
            </ul>
          </div>

          <div>
            <h3 className="panel-title">C. Student Engagement</h3>
            <ul className="feature-group-list">
              <li>Extracurricular_Activities (No, Yes)</li>
              <li>Motivation_Level (Low, Medium, High)</li>
              <li>Hours_Studied (1–44)</li>
              <li>Attendance (60–100)</li>
              <li>Sleep_Hours (4–10)</li>
              <li>Tutoring_Sessions (0–8)</li>
              <li>Physical_Activity (0–6)</li>
            </ul>
          </div>

          <div>
            <h3 className="panel-title">D. Academic Performance</h3>
            <ul className="feature-group-list">
              <li>Previous_Scores (50–100)</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="panel" aria-labelledby="about-disclaimer-title">
        <div className="panel-header">
          <h2 id="about-disclaimer-title" className="panel-title">
            Disclaimer
          </h2>
        </div>
        <p className="about-prose">
          Predicted examination scores returned by the external ML model are
          statistical estimates based on submitted input factors. They should
          not be treated as definitive measures of a student&apos;s academic ability
          or used as the sole basis for educational decisions.
        </p>
      </section>
    </div>
  )
}
