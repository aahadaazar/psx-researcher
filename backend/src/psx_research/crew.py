from typing import List

from crewai import Agent, Crew, Process, Task
from crewai.agents.agent_builder.base_agent import BaseAgent
from crewai.project import CrewBase, agent, crew, task
from crewai_tools import SerperDevTool, ScrapeWebsiteTool

search_tool = SerperDevTool()
scrape_tool = ScrapeWebsiteTool()


# AGENT_PROGRESS_SYNC_MOD: Added status_callback support for granular progress tracking
@CrewBase
class PsxResearch:
    """PsxResearch crew"""

    agents: List[BaseAgent]
    tasks: List[Task]

    # Added __init__ to accept status_callback
    def __init__(self, status_callback=None):
        self.status_callback = status_callback

    def _update_status(self, status: str):
        if self.status_callback:
            self.status_callback(status)

    @agent
    def research_agent(self) -> Agent:
        return Agent(
            config=self.agents_config["research_agent"],  # type: ignore[index]
            tools=[search_tool, scrape_tool],
            verbose=True,
        )

    @agent
    def analyst_agent(self) -> Agent:
        return Agent(
            config=self.agents_config["analyst_agent"],  # type: ignore[index]
            verbose=True,
        )

    @agent
    def stocks_agent(self) -> Agent:
        return Agent(
            config=self.agents_config["stocks_agent"],  # type: ignore[index]
            verbose=True,
        )

    @task
    def research_task(self) -> Task:
        return Task(
            config=self.tasks_config["research_task"],  # type: ignore[index]
            # AGENT_PROGRESS_SYNC_MOD: Track start of analysis phase
            callback=lambda x: self._update_status("Analyzing")
        )

    @task
    def analysis_task(self) -> Task:
        return Task(
            config=self.tasks_config["analysis_task"],  # type: ignore[index]
            output_file="src/report/{company}_analysis.md",
            # AGENT_PROGRESS_SYNC_MOD: Transition to report generation phase
            callback=lambda x: self._update_status("Generating Report")
        )

    @task
    def stocks_task(self) -> Task:
        return Task(
            config=self.tasks_config["stocks_task"],  # type: ignore[index],
            output_file="src/report/{company}_stock.md",
        )

    @crew
    def crew(self) -> Crew:
        """Creates the PsxResearch crew"""

        return Crew(
            agents=self.agents,  # Automatically created by the @agent decorator
            tasks=self.tasks,  # Automatically created by the @task decorator
            process=Process.sequential,
            verbose=True,
        )
