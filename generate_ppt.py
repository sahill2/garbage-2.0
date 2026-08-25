import sys
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN

def create_presentation():
    prs = Presentation()
    # Set to widescreen 16:9
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    # Colors
    bg_color = RGBColor(11, 15, 26)       # Slate-950 (Dark Theme)
    title_color = RGBColor(16, 185, 129)   # Emerald Green Accent
    white = RGBColor(255, 255, 255)
    gray = RGBColor(148, 163, 184)        # Slate-400 Text
    accent_blue = RGBColor(34, 211, 238)  # Cyan-400 Accent

    def set_slide_background(slide):
        background = slide.background
        fill = background.fill
        fill.solid()
        fill.fore_color.rgb = bg_color

    def add_title(slide, text):
        txBox = slide.shapes.add_textbox(Inches(0.75), Inches(0.4), Inches(11.83), Inches(1.0))
        tf = txBox.text_frame
        tf.word_wrap = True
        tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0
        p = tf.paragraphs[0]
        p.text = text
        p.font.name = 'Segoe UI'
        p.font.size = Pt(38)
        p.font.bold = True
        p.font.color.rgb = title_color
        return txBox

    # ==================== SLIDE 1: COVER SLIDE ====================
    slide_layout = prs.slide_layouts[6] # Blank
    slide1 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide1)

    # Main Title Box
    title_box = slide1.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(11.83), Inches(3.0))
    tf1 = title_box.text_frame
    tf1.word_wrap = True
    
    p1 = tf1.paragraphs[0]
    p1.text = "ECOROUTE AI"
    p1.font.name = 'Segoe UI'
    p1.font.size = Pt(64)
    p1.font.bold = True
    p1.font.color.rgb = title_color
    p1.alignment = PP_ALIGN.LEFT
    
    p2 = tf1.add_paragraph()
    p2.text = "Smart Waste Management & Citizen Reporting Platform"
    p2.font.name = 'Segoe UI'
    p2.font.size = Pt(24)
    p2.font.bold = True
    p2.font.color.rgb = white
    p2.space_before = Pt(10)
    p2.alignment = PP_ALIGN.LEFT

    p3 = tf1.add_paragraph()
    p3.text = "Problem Statement ID: 8-L | Ahmedabad Municipal Corporation (AMC) Demo Dataset"
    p3.font.name = 'Segoe UI'
    p3.font.size = Pt(16)
    p3.font.color.rgb = accent_blue
    p3.space_before = Pt(15)

    # Team Box (Right Aligned/Bottom Left)
    team_box = slide1.shapes.add_textbox(Inches(0.75), Inches(5.2), Inches(11.83), Inches(1.8))
    tf_team = team_box.text_frame
    tf_team.word_wrap = True
    p_team1 = tf_team.paragraphs[0]
    p_team1.text = "Submitted by: [Your Team Name]"
    p_team1.font.name = 'Segoe UI'
    p_team1.font.size = Pt(14)
    p_team1.font.bold = True
    p_team1.font.color.rgb = white

    p_team2 = tf_team.add_paragraph()
    p_team2.text = "College: [Your College Name, e.g., LDRP Institute of Technology & Research]\nTeam Leader: [Leader Name] | Team Members: [Member Names]"
    p_team2.font.name = 'Segoe UI'
    p_team2.font.size = Pt(12)
    p_team2.font.color.rgb = gray
    p_team2.space_before = Pt(5)


    # ==================== SLIDE 2: PROBLEM STATEMENT ====================
    slide2 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide2)
    add_title(slide2, "The Real-World Problem")

    content_box = slide2.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(11.83), Inches(4.8))
    tf2 = content_box.text_frame
    tf2.word_wrap = True
    
    problems = [
        ("Inefficient Citizen Reporting Channels", "Traditional grievance systems lack accurate GPS coordinates and live updates, causing high response latency and public frustration."),
        ("Wasted Resources from Duplicate Complaints", "Multiple citizens reporting the same overflowing bin generates redundant tickets, overloading municipal dispatchers and fleet coordinators."),
        ("Fuel-Heavy Static Fleet Routes", "Collection trucks travel static routes daily, ignoring actual waste levels. This causes high fuel costs, high carbon emissions, and skipped overflowing zones."),
        ("Reactive Garbage Collection Model", "Sanitation boards clear waste after complaints accumulate, missing opportunities for proactive scheduling based on historical averages and generation forecasting.")
    ]

    for title, desc in problems:
        p_title = tf2.add_paragraph() if tf2.text else tf2.paragraphs[0]
        p_title.text = f"•  {title}"
        p_title.font.name = 'Segoe UI'
        p_title.font.size = Pt(18)
        p_title.font.bold = True
        p_title.font.color.rgb = white
        if tf2.text: p_title.space_before = Pt(12)

        p_desc = tf2.add_paragraph()
        p_desc.text = f"   {desc}"
        p_desc.font.name = 'Segoe UI'
        p_desc.font.size = Pt(14)
        p_desc.font.color.rgb = gray
        p_desc.space_before = Pt(2)


    # ==================== SLIDE 3: PROPOSED SOLUTION ====================
    slide3 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide3)
    add_title(slide3, "Proposed Solution: EcoRoute AI")

    content_box = slide3.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(11.83), Inches(4.8))
    tf3 = content_box.text_frame
    tf3.word_wrap = True

    sol_points = [
        ("Citizen Feedback Portal", "1-click GPS detection + Leaflet interactive pin placement. Category classification and live 5-step visual tracking timeline from submission to resolution."),
        ("Municipal Operations Command", "A real-time command center mapping fleet vehicles, active reports, risk circles, and duplicate indicators. Powered by an intelligent vehicle recommender."),
        ("Fleet Driver Console", "Widescreen navigation, vehicle telemetry indicators (bin load payload bar, fuel level), and instant completion markers that resolve complaints via WebSocket ticks."),
        ("Dynamic Optimization Loop", "Autonomous Tri-Agent Decision Engine + FastAPI Random Forest generator + Google OR-Tools VRP Solver working in unison to provide real-time municipal routing adjustments.")
    ]

    for title, desc in sol_points:
        p_title = tf3.add_paragraph() if tf3.text else tf3.paragraphs[0]
        p_title.text = f"✔  {title}"
        p_title.font.name = 'Segoe UI'
        p_title.font.size = Pt(18)
        p_title.font.bold = True
        p_title.font.color.rgb = accent_blue
        if tf3.text: p_title.space_before = Pt(12)

        p_desc = tf3.add_paragraph()
        p_desc.text = f"   {desc}"
        p_desc.font.name = 'Segoe UI'
        p_desc.font.size = Pt(14)
        p_desc.font.color.rgb = gray
        p_desc.space_before = Pt(2)


    # ==================== SLIDE 4: SYSTEM ARCHITECTURE ====================
    slide4 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide4)
    add_title(slide4, "Technical Architecture & Tech Stack")

    # We will split this slide into two columns: Left for Tech Stack, Right for Flow
    left_box = slide4.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(5.5), Inches(4.8))
    tf_left = left_box.text_frame
    tf_left.word_wrap = True
    
    p_tech_hdr = tf_left.paragraphs[0]
    p_tech_hdr.text = "Platform Technology Stack"
    p_tech_hdr.font.name = 'Segoe UI'
    p_tech_hdr.font.size = Pt(20)
    p_tech_hdr.font.bold = True
    p_tech_hdr.font.color.rgb = white
    
    techs = [
        ("Frontend Client", "React 18, Vite, Tailwind CSS, Leaflet Maps, Recharts, Lucide Icons"),
        ("Backend Services", "Node.js, Express, TypeScript, Socket.IO (WebSockets), JWT Security"),
        ("Database Layer", "MongoDB, Mongoose ORM, Autonomous In-Memory DB Fallback Store"),
        ("ML & Math Engine", "FastAPI (Python), Google OR-Tools VRP Solver, Scikit-Learn, Pandas")
    ]

    for title, desc in techs:
        p_t = tf_left.add_paragraph()
        p_t.text = f"• {title}:"
        p_t.font.name = 'Segoe UI'
        p_t.font.size = Pt(15)
        p_t.font.bold = True
        p_t.font.color.rgb = title_color
        p_t.space_before = Pt(8)

        p_d = tf_left.add_paragraph()
        p_d.text = f"  {desc}"
        p_d.font.name = 'Segoe UI'
        p_d.font.size = Pt(13)
        p_d.font.color.rgb = gray

    # Right Box for Key Flows
    right_box = slide4.shapes.add_textbox(Inches(6.8), Inches(1.8), Inches(5.7), Inches(4.8))
    tf_right = right_box.text_frame
    tf_right.word_wrap = True

    p_flow_hdr = tf_right.paragraphs[0]
    p_flow_hdr.text = "Key Operational Flows"
    p_flow_hdr.font.name = 'Segoe UI'
    p_flow_hdr.font.size = Pt(20)
    p_flow_hdr.font.bold = True
    p_flow_hdr.font.color.rgb = white

    flows = [
        ("Bi-Directional Telemetry Ticks", "Socket.IO emits coordinates from vehicles every 2.5s. Dashboard renders active vehicle trucks crawling on map routes."),
        ("Offline Safe Execution", "If Python microservice or MongoDB is offline, platform switches to a client-side Nearest-Neighbor VRP & JS In-Memory DB, guaranteeing 100% operational uptime."),
        ("Reverse Geocoding", "Translates raw latitude/longitude into human-readable locations (e.g. CG Road) using OpenStreetMap Nominatim APIs.")
    ]

    for title, desc in flows:
        p_f = tf_right.add_paragraph()
        p_f.text = f"→ {title}"
        p_f.font.name = 'Segoe UI'
        p_f.font.size = Pt(15)
        p_f.font.bold = True
        p_f.font.color.rgb = accent_blue
        p_f.space_before = Pt(8)

        p_e = tf_right.add_paragraph()
        p_e.text = f"  {desc}"
        p_e.font.name = 'Segoe UI'
        p_e.font.size = Pt(13)
        p_e.font.color.rgb = gray


    # ==================== SLIDE 5: TRI-AGENT DECISION ENGINE ====================
    slide5 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide5)
    add_title(slide5, "Autonomous Tri-Agent AI Decision Engine")

    content_box = slide5.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(11.83), Inches(4.8))
    tf5 = content_box.text_frame
    tf5.word_wrap = True

    agents = [
        ("Agent 1: Waste Analysis & Priority Triage", 
         "Calculates a priority score (0–100) using a rule engine combining severity inputs, waste classification (e.g., medical, electronic waste get auto-boosted), and description NLP filters. Recommends ROUTINE vs URGENT collections."),
        ("Agent 2: Hotspot Intelligence Forecaster", 
         "Monitors historical baselines against real-time complaint spikes in specific zones. Interfaces with the Random Forest model to calculate hotspot probability and recommends optimal collection time windows."),
        ("Agent 3: Collection Decision Dispatcher", 
         "Performs fleet load-balancing. When an admin receives a ticket, Agent 3 calculates feasibility scores for available trucks, selecting candidates based on vehicle distance (km) and remaining payload capacity (kg).")
    ]

    for title, desc in agents:
        p_title = tf5.add_paragraph() if tf5.text else tf5.paragraphs[0]
        p_title.text = f"🤖  {title}"
        p_title.font.name = 'Segoe UI'
        p_title.font.size = Pt(18)
        p_title.font.bold = True
        p_title.font.color.rgb = title_color
        if tf5.text: p_title.space_before = Pt(12)

        p_desc = tf5.add_paragraph()
        p_desc.text = f"   {desc}"
        p_desc.font.name = 'Segoe UI'
        p_desc.font.size = Pt(14)
        p_desc.font.color.rgb = gray
        p_desc.space_before = Pt(2)


    # ==================== SLIDE 6: MACHINE LEARNING & VRP OPTIMIZATION ====================
    slide6 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide6)
    add_title(slide6, "ML Hotspots & Google OR-Tools Solver")

    left_box = slide6.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(5.6), Inches(4.8))
    tf_left = left_box.text_frame
    tf_left.word_wrap = True

    p_ml_hdr = tf_left.paragraphs[0]
    p_ml_hdr.text = "1. Random Forest Predictions"
    p_ml_hdr.font.name = 'Segoe UI'
    p_ml_hdr.font.size = Pt(20)
    p_ml_hdr.font.bold = True
    p_ml_hdr.font.color.rgb = white

    ml_points = [
        ("Algorithm", "Scikit-Learn RandomForestRegressor & RandomForestClassifier models trained on 2,000 baseline records."),
        ("Model Inputs", "Day of the week, population density, historical baseline averages, recent complaints frequency, collection cycles."),
        ("Prediction Outputs", "Predicts next 24h waste volume (kg), hotspot probability (%), and maps zones to LOW, MEDIUM, HIGH, and CRITICAL risk levels.")
    ]

    for title, desc in ml_points:
        p_t = tf_left.add_paragraph()
        p_t.text = f"• {title}:"
        p_t.font.name = 'Segoe UI'
        p_t.font.size = Pt(15)
        p_t.font.bold = True
        p_t.font.color.rgb = title_color
        p_t.space_before = Pt(8)

        p_d = tf_left.add_paragraph()
        p_d.text = f"  {desc}"
        p_d.font.name = 'Segoe UI'
        p_d.font.size = Pt(13)
        p_d.font.color.rgb = gray

    # Right Box
    right_box = slide6.shapes.add_textbox(Inches(6.8), Inches(1.8), Inches(5.7), Inches(4.8))
    tf_right = right_box.text_frame
    tf_right.word_wrap = True

    p_vrp_hdr = tf_right.paragraphs[0]
    p_vrp_hdr.text = "2. Vehicle Routing Problem (VRP)"
    p_vrp_hdr.font.name = 'Segoe UI'
    p_vrp_hdr.font.size = Pt(20)
    p_vrp_hdr.font.bold = True
    p_vrp_hdr.font.color.rgb = white

    vrp_points = [
        ("Solver Engine", "Google OR-Tools routing package (PATH_CHEAPEST_ARC search heuristic)."),
        ("Core Constraints", "Vehicle capacity constraints (payload limits), depot start/end loops, coordinates-based Haversine distance matrix."),
        ("Proven Efficiency Gain", "Reduces total vehicle mileage by up to 30.9%, saving fuel, cutting operational costs, and reducing vehicle emissions.")
    ]

    for title, desc in vrp_points:
        p_f = tf_right.add_paragraph()
        p_f.text = f"→ {title}:"
        p_f.font.name = 'Segoe UI'
        p_f.font.size = Pt(15)
        p_f.font.bold = True
        p_f.font.color.rgb = accent_blue
        p_f.space_before = Pt(8)

        p_e = tf_right.add_paragraph()
        p_e.text = f"  {desc}"
        p_e.font.name = 'Segoe UI'
        p_e.font.size = Pt(13)
        p_e.font.color.rgb = gray


    # ==================== SLIDE 7: END-TO-END WORKFLOW ====================
    slide7 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide7)
    add_title(slide7, "End-to-End Operational Demo Flow")

    content_box = slide7.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(11.83), Inches(4.8))
    tf7 = content_box.text_frame
    tf7.word_wrap = True

    steps = [
        ("1. Citizen Reporting", "Citizen captures geolocation, chooses waste category, describes the issue, uploads a photo, and submits the report."),
        ("2. Real-Time Command Center Triage", "Waste Analysis Agent classifies priority. Duplicate detection alerts dispatcher if report is within 150m. Intelligent dispatch matches nearest truck with capacity."),
        ("3. OR-Tools Routing Execution", "Admin clicks 'Run OR-Tools Route Optimizer'. Python service computes optimized multi-stop sequences. Polylines and distance saved metrics render instantly on map."),
        ("4. Fleet Driver Collection", "Truck driver receives the route stop sequence, telemetry monitors load and fuel. Tap 'Mark Collection Complete' updates database, Socket.io broadcasts update, and citizen's resolution tracker updates to RESOLVED.")
    ]

    for title, desc in steps:
        p_title = tf7.add_paragraph() if tf7.text else tf7.paragraphs[0]
        p_title.text = f"{title}"
        p_title.font.name = 'Segoe UI'
        p_title.font.size = Pt(16)
        p_title.font.bold = True
        p_title.font.color.rgb = accent_blue
        if tf7.text: p_title.space_before = Pt(10)

        p_desc = tf7.add_paragraph()
        p_desc.text = f"   {desc}"
        p_desc.font.name = 'Segoe UI'
        p_desc.font.size = Pt(13)
        p_desc.font.color.rgb = gray
        p_desc.space_before = Pt(1)


    # ==================== SLIDE 8: REAL WORLD IMPACT ====================
    slide8 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide8)
    add_title(slide8, "Real-World Impact & AMC Case Feasibility")

    content_box = slide8.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(11.83), Inches(4.8))
    tf8 = content_box.text_frame
    tf8.word_wrap = True

    impacts = [
        ("Municipal Cost Savings", "30% reduction in vehicle mileage translates directly to fuel savings, reducing fleet maintenance budgets and optimizing tax-payer funds."),
        ("Environmental Sustainability", "Fewer miles driven by heavy diesel trucks significantly reduces municipal carbon emissions and carbon footprints."),
        ("Enhanced Public Health", "Rapid clearing of critical waste (especially toxic electronic and medical materials) prevents groundwater leaching and pathogen spreading."),
        ("Open Citizens-Municipal trust", "A transparent reporting timeline builds community engagement and provides visual accountability for municipal performance.")
    ]

    for title, desc in impacts:
        p_title = tf8.add_paragraph() if tf8.text else tf8.paragraphs[0]
        p_title.text = f"⭐  {title}"
        p_title.font.name = 'Segoe UI'
        p_title.font.size = Pt(18)
        p_title.font.bold = True
        p_title.font.color.rgb = title_color
        if tf8.text: p_title.space_before = Pt(12)

        p_desc = tf8.add_paragraph()
        p_desc.text = f"   {desc}"
        p_desc.font.name = 'Segoe UI'
        p_desc.font.size = Pt(14)
        p_desc.font.color.rgb = gray
        p_desc.space_before = Pt(2)


    # ==================== SLIDE 9: FUTURE SCOPE ====================
    slide9 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide9)
    add_title(slide9, "Future Scope & Scale Strategy")

    content_box = slide9.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(11.83), Inches(4.8))
    tf9 = content_box.text_frame
    tf9.word_wrap = True

    scopes = [
        ("IoT Smart Bin Sensors", "Ultrasonic bin depth sensors can stream real-time volume parameters. Routes will adjust dynamically on sensor values, bypass-reporting altogether."),
        ("Camera-Edge computer vision", "Integrating lightweight classification models (like YOLOv8/MobileNet) in citizen app cameras to auto-verify waste presence, category, and estimate volume before submit."),
        ("Driver Turn-by-Turn GPS voice navigation", "Add interactive voice directions to the driver dashboard to support driver navigation through dense city lanes."),
        ("Gamified Citizen Cleanliness Indexes", "Introducing AMC Cleanliness leaderboard scoring for resident neighborhoods, promoting organic recycling and reducing general litter.")
    ]

    for title, desc in scopes:
        p_title = tf9.add_paragraph() if tf9.text else tf9.paragraphs[0]
        p_title.text = f"🚀  {title}"
        p_title.font.name = 'Segoe UI'
        p_title.font.size = Pt(18)
        p_title.font.bold = True
        p_title.font.color.rgb = accent_blue
        if tf9.text: p_title.space_before = Pt(12)

        p_desc = tf9.add_paragraph()
        p_desc.text = f"   {desc}"
        p_desc.font.name = 'Segoe UI'
        p_desc.font.size = Pt(14)
        p_desc.font.color.rgb = gray
        p_desc.space_before = Pt(2)


    # ==================== SLIDE 10: TEAM PROFILE & CONCL ====================
    slide10 = prs.slides.add_slide(slide_layout)
    set_slide_background(slide10)
    add_title(slide10, "Conclusion & Team Profile")

    # Left Column: Team Roles
    left_box = slide10.shapes.add_textbox(Inches(0.75), Inches(1.8), Inches(5.8), Inches(4.8))
    tf_left = left_box.text_frame
    tf_left.word_wrap = True

    p_team_hdr = tf_left.paragraphs[0]
    p_team_hdr.text = "Team Structure & Responsibilities"
    p_team_hdr.font.name = 'Segoe UI'
    p_team_hdr.font.size = Pt(20)
    p_team_hdr.font.bold = True
    p_team_hdr.font.color.rgb = white

    roles = [
        ("Team Leader", "Overall architecture, integration, and VRP optimization logic."),
        ("Frontend Developer", "React dashboards, Leaflet mapping components, and UI/UX styling."),
        ("Backend Developer", "Node.js REST API routes, Socket.IO real-time channels, Mongoose schemas."),
        ("ML / Python Specialist", "Uvicorn FastAPI endpoints, Random Forest model training, OR-Tools integration.")
    ]

    for title, desc in roles:
        p_r = tf_left.add_paragraph()
        p_r.text = f"• {title}:"
        p_r.font.name = 'Segoe UI'
        p_r.font.size = Pt(15)
        p_r.font.bold = True
        p_r.font.color.rgb = title_color
        p_r.space_before = Pt(8)

        p_d = tf_left.add_paragraph()
        p_d.text = f"  {desc}"
        p_d.font.name = 'Segoe UI'
        p_d.font.size = Pt(13)
        p_d.font.color.rgb = gray

    # Right Column: Main Summary
    right_box = slide10.shapes.add_textbox(Inches(6.8), Inches(1.8), Inches(5.7), Inches(4.8))
    tf_right = right_box.text_frame
    tf_right.word_wrap = True

    p_sum_hdr = tf_right.paragraphs[0]
    p_sum_hdr.text = "EcoRoute AI Summary"
    p_sum_hdr.font.name = 'Segoe UI'
    p_sum_hdr.font.size = Pt(20)
    p_sum_hdr.font.bold = True
    p_sum_hdr.font.color.rgb = white

    summary_paras = [
        "EcoRoute AI is a comprehensive, production-ready municipal management platform ready to deploy for smart waste management campaigns.",
        "By merging modern web systems, machine learning forecasting, and Google OR-Tools constraint optimization, we transform a historically reactive public utility into a highly efficient, proactive service.",
        "We are ready to demonstrate the live code and answer any questions. Thank you!"
    ]

    for sp in summary_paras:
        p_sp = tf_right.add_paragraph()
        p_sp.text = sp
        p_sp.font.name = 'Segoe UI'
        p_sp.font.size = Pt(14)
        p_sp.font.color.rgb = gray
        p_sp.space_before = Pt(10)
        p_sp.alignment = PP_ALIGN.LEFT


    # Save file
    prs.save("EcoRoute_AI_SIH_Presentation.pptx")
    print("[Success] Presentation generated and saved as EcoRoute_AI_SIH_Presentation.pptx in the root workspace directory.")

if __name__ == "__main__":
    create_presentation()
