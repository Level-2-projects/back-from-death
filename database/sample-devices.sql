-- Optional, repeatable sample equipment data for demonstrations and local development.
-- Run after database/database.sql has created the devices table.
-- Existing rows with the same sample asset_tag are left unchanged.

INSERT INTO devices (
    asset_tag,
    name,
    category,
    location,
    manufacturer,
    model,
    serial_number,
    status
)
SELECT
    samples.asset_tag,
    samples.name,
    samples.category,
    samples.location,
    samples.manufacturer,
    samples.model,
    samples.serial_number,
    samples.status
FROM (
    SELECT
        'SAMPLE-LAB-001' AS asset_tag,
        'Student Workstation 01' AS name,
        'Computer / Workstation' AS category,
        'Computer Lab' AS location,
        'Dell' AS manufacturer,
        'OptiPlex 7010' AS model,
        'SAMPLE-PC-001' AS serial_number,
        'available' AS status
    UNION ALL SELECT
        'SAMPLE-LAB-002', 'Multifunction Printer 01', 'Printer / Scanner',
        'Administration Office', 'HP', 'LaserJet Pro MFP', 'SAMPLE-PRN-001', 'available'
    UNION ALL SELECT
        'SAMPLE-LAB-003', 'Core Network Switch 01', 'Network Switch / Router',
        'Network Cabinet A', 'Cisco', 'Catalyst 9200', 'SAMPLE-NET-001', 'available'
    UNION ALL SELECT
        'SAMPLE-LAB-004', 'Lecture Room Projector 01', 'Projector',
        'Lecture Room 1', 'Epson', 'EB-FH52', 'SAMPLE-PRJ-001', 'available'
    UNION ALL SELECT
        'SAMPLE-LAB-005', 'Teaching Microscope 01', 'Microscope',
        'Biology Lab', 'Olympus', 'CX23', 'SAMPLE-MIC-001', 'available'
    UNION ALL SELECT
        'SAMPLE-LAB-006', 'Digital Oscilloscope 01', 'Oscilloscope',
        'Electronics Lab', 'Keysight', 'DSOX1204G', 'SAMPLE-OSC-001', 'available'
    UNION ALL SELECT
        'SAMPLE-LAB-007', 'Bench Power Supply 01', 'Power Supply',
        'Electronics Lab', 'Keysight', 'E36103B', 'SAMPLE-PSU-001', 'available'
    UNION ALL SELECT
        'SAMPLE-LAB-008', 'Environmental Sensor Kit 01', 'Lab Sensor / Measurement Kit',
        'Instrumentation Lab', 'Vernier', 'Go Direct Sensor Kit', 'SAMPLE-SEN-001', 'available'
    UNION ALL SELECT
        'SAMPLE-LAB-009', 'Laboratory HVAC Unit 01', 'Air Conditioning / HVAC Unit',
        'Main Laboratory', 'Carrier', 'Comfort Series', 'SAMPLE-HVAC-001', 'maintenance'
) AS samples
WHERE NOT EXISTS (
    SELECT 1
    FROM devices AS existing
    WHERE existing.asset_tag = samples.asset_tag
);
